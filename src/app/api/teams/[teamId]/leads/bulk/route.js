import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { bulkImportQueue } from '@/lib/queue';
import connectDB from '@/lib/db';
import Lead from '@/models/Lead';
import { z } from 'zod';

const bulkLeadSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200),
  email: z.string().email('Valid email is required').max(320),
  phone: z.string().max(50).optional().or(z.literal('')),
  website: z.string().max(500).optional().or(z.literal('')),
  value: z.number().min(0).optional(),
  source: z.string().max(100).optional(),
  nextActivity: z.string().max(500).optional().or(z.literal('')),
  labels: z.array(z.string().max(50)).max(20).optional(),
  owner: z.string().optional().or(z.literal('')),
});

const bulkImportSchema = z.object({
  leads: z.array(bulkLeadSchema).min(1).max(1000),
  projectId: z.string().optional(),
});

// POST /api/teams/:teamId/leads/bulk — enqueue bulk import job
export async function POST(req, { params }) {
  try {
    const { teamId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const body = await req.json();
    const { leads, projectId } = bulkImportSchema.parse(body);

    await connectDB();

    // Dedupe within payload (keep first occurrence of each normalized email)
    const seenInPayload = new Set();
    const dedupedLeads = [];
    const skippedWithinPayload = [];
    for (const lead of leads) {
      const normalized = String(lead.email || '').toLowerCase().trim();
      if (!normalized) { dedupedLeads.push(lead); continue; }
      if (seenInPayload.has(normalized)) {
        skippedWithinPayload.push(normalized);
        continue;
      }
      seenInPayload.add(normalized);
      dedupedLeads.push({ ...lead, email: normalized });
    }

    // Check which of those emails already exist globally in the leads collection
    const payloadEmails = dedupedLeads.map((l) => l.email).filter(Boolean);
    const existing = payloadEmails.length
      ? await Lead.find({ email: { $in: payloadEmails } }).select('email').lean()
      : [];
    const existingSet = new Set(existing.map((e) => String(e.email || '').toLowerCase().trim()));

    const acceptedLeads = [];
    const skippedDuplicateEmails = [...skippedWithinPayload];
    for (const lead of dedupedLeads) {
      if (lead.email && existingSet.has(lead.email)) {
        skippedDuplicateEmails.push(lead.email);
        continue;
      }
      acceptedLeads.push(lead);
    }

    if (acceptedLeads.length === 0) {
      return NextResponse.json(
        {
          error: 'ALL_DUPLICATES',
          message: `All ${leads.length} lead${leads.length > 1 ? 's' : ''} were skipped — every email already exists.`,
          skippedDuplicates: skippedDuplicateEmails.length,
          skippedEmails: skippedDuplicateEmails.slice(0, 50),
        },
        { status: 409 }
      );
    }

    const job = await bulkImportQueue.add('bulk-import', {
      teamId,
      userId: payload.sub,
      leads: acceptedLeads,
      projectId: projectId || undefined,
    });

    return NextResponse.json(
      {
        jobId: job.id,
        status: 'queued',
        total: acceptedLeads.length,
        submitted: leads.length,
        skippedDuplicates: skippedDuplicateEmails.length,
        skippedEmails: skippedDuplicateEmails.slice(0, 50),
      },
      { status: 202 }
    );
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Invalid bulk import data', details: err.errors },
        { status: 400 }
      );
    }
    return handleApiError(err);
  }
}
