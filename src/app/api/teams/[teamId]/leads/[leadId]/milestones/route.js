import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError, throwNotFound } from '@/lib/errors';
import connectDB from '@/lib/db';
import Lead from '@/models/Lead';
import LeadMilestone from '@/models/LeadMilestone';
import { z } from 'zod';

const createMilestoneSchema = z.object({
  title: z.string().min(1).max(200).trim(),
  dueDate: z.string().optional().nullable(),
  status: z.enum(['Pending', 'In Progress', 'Completed']).default('Pending'),
});

// GET /api/teams/:teamId/leads/:leadId/milestones
export async function GET(req, { params }) {
  try {
    const { teamId, leadId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();

    const lead = await Lead.findOne({ _id: leadId, teamId }).lean();
    if (!lead) throwNotFound('Lead not found');

    const milestones = await LeadMilestone.find({ leadId, teamId })
      .sort({ dueDate: 1, createdAt: 1 })
      .lean();

    return NextResponse.json({ milestones });
  } catch (err) {
    return handleApiError(err);
  }
}

// POST /api/teams/:teamId/leads/:leadId/milestones
export async function POST(req, { params }) {
  try {
    const { teamId, leadId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();

    const lead = await Lead.findOne({ _id: leadId, teamId }).lean();
    if (!lead) throwNotFound('Lead not found');

    const body = await req.json();
    const data = createMilestoneSchema.parse(body);

    const milestone = await LeadMilestone.create({
      leadId,
      teamId,
      createdBy: payload.sub,
      title: data.title,
      dueDate: data.dueDate ? new Date(data.dueDate) : null,
      status: data.status,
    });

    return NextResponse.json({ milestone }, { status: 201 });
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Invalid milestone data', details: err.errors },
        { status: 400 }
      );
    }
    return handleApiError(err);
  }
}
