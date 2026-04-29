import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError, throwNotFound, throwValidation } from '@/lib/errors';
import connectDB from '@/lib/db';
import Lead from '@/models/Lead';
import KeyContact from '@/models/KeyContact';
import { z } from 'zod';

const createSchema = z.object({
  name: z.string().trim().max(100).default(''),
  email: z.string().email().toLowerCase().trim(),
  phone: z.string().trim().max(50).default(''),
});

// GET /api/teams/:teamId/leads/:leadId/key-contacts
export async function GET(req, { params }) {
  try {
    const { teamId, leadId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();

    const lead = await Lead.findOne({ _id: leadId, teamId }).lean();
    if (!lead) throwNotFound('Lead not found');

    const contacts = await KeyContact.find({ leadId, teamId })
      .sort({ createdAt: 1 })
      .lean();

    return NextResponse.json({ contacts });
  } catch (err) {
    return handleApiError(err);
  }
}

// POST /api/teams/:teamId/leads/:leadId/key-contacts
export async function POST(req, { params }) {
  try {
    const { teamId, leadId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();

    const lead = await Lead.findOne({ _id: leadId, teamId }).lean();
    if (!lead) throwNotFound('Lead not found');

    const body = await req.json();
    const data = createSchema.parse(body);

    // Prevent duplicate email on same lead
    const existing = await KeyContact.findOne({ leadId, teamId, email: data.email }).lean();
    if (existing) throwValidation('A contact with this email already exists for this lead');

    const contact = await KeyContact.create({ leadId, teamId, ...data });

    return NextResponse.json({ contact }, { status: 201 });
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Invalid contact data', details: err.errors },
        { status: 400 }
      );
    }
    return handleApiError(err);
  }
}
