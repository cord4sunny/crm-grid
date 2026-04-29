import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { cacheInvalidate } from '@/lib/cache';
import { handleApiError, throwNotFound, throwForbidden } from '@/lib/errors';
import { getTeamRole, canAccessLead } from '@/lib/rbac';
import connectDB from '@/lib/db';
import Lead from '@/models/Lead';
import Activity from '@/models/Activity';
import Project from '@/models/Project';
import { z } from 'zod';

// GET /api/teams/:teamId/leads/:leadId — cached 60s
export async function GET(req, { params }) {
  try {
    const { teamId, leadId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();

    const teamRole = await getTeamRole(teamId, payload.sub);

    const lead = await Lead.findOne({ _id: leadId, teamId }).lean();
    if (!lead) throwNotFound('Lead not found');

    // Non-admin/manager users can view leads they own OR leads in projects they're assigned to
    let assignedProjectIds = [];
    if (teamRole === 'SALES_REP') {
      const assigned = await Project.find({ teamId, 'members.userId': payload.sub }).select('_id').lean();
      assignedProjectIds = assigned.map(p => p._id);
    }
    if (!canAccessLead(lead, payload.sub, teamRole, assignedProjectIds)) {
      throwForbidden('You do not have access to this lead');
    }

    return NextResponse.json(lead);
  } catch (err) {
    return handleApiError(err);
  }
}

// PATCH /api/teams/:teamId/leads/:leadId — update fields
const nullableStr = (schema) => schema.optional().nullable().or(z.literal(''));

const updateLeadSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  email: nullableStr(z.string().email()),
  phone: nullableStr(z.string().max(50)),
  website: nullableStr(z.string().max(500)),
  value: z.union([z.number().min(0), z.string().transform(v => (v === '' || v == null) ? null : Number(v))]).optional().nullable(),
  source: z.string().max(100).optional().nullable(),
  sourceChannel: nullableStr(z.string().max(100)),
  sourceChannelId: nullableStr(z.string().max(200)),
  nextActivity: nullableStr(z.string().max(500)),
  expectedCloseDate: z.string().optional().nullable().or(z.literal('')),
  labels: z.array(z.string().max(50)).max(20).optional().nullable(),
  ownerId: z.string().optional().nullable(),
  comments: nullableStr(z.string().max(5000)),
  onboardedAt: z.string().optional().nullable().or(z.literal('')),
}).passthrough();

export async function PATCH(req, { params }) {
  try {
    const { teamId, leadId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const body = await req.json();
    const data = updateLeadSchema.parse(body);

    await connectDB();

    const teamRole = await getTeamRole(teamId, payload.sub);

    const lead = await Lead.findOne({ _id: leadId, teamId });
    if (!lead) throwNotFound('Lead not found');

    // Non-admin/manager users can edit leads they own OR leads in projects they're assigned to
    let assignedProjectIds = [];
    if (teamRole === 'SALES_REP') {
      const assigned = await Project.find({ teamId, 'members.userId': payload.sub }).select('_id').lean();
      assignedProjectIds = assigned.map(p => p._id);
    }
    if (!canAccessLead(lead, payload.sub, teamRole, assignedProjectIds)) {
      throwForbidden('You do not have access to this lead');
    }

    // Build update object — only set known fields
    const ALLOWED = ['title','email','phone','website','value','source','sourceChannel','sourceChannelId','nextActivity','expectedCloseDate','labels','ownerId','comments','onboardedAt'];
    const updateFields = {};
    for (const key of ALLOWED) {
      if (data[key] !== undefined) {
        if ((key === 'expectedCloseDate' || key === 'onboardedAt') && data[key]) {
          updateFields[key] = new Date(data[key]);
        } else {
          updateFields[key] = data[key];
        }
      }
    }

    const updated = await Lead.findOneAndUpdate(
      { _id: leadId, teamId },
      { $set: updateFields },
      { new: true, lean: true }
    );

    // Log LEAD_UPDATED activity
    await Activity.create({
      teamId,
      userId: payload.sub,
      leadId,
      type: 'LEAD_UPDATED',
      description: `Updated lead "${updated.title}"`,
      metadata: { updatedFields: Object.keys(updateFields) },
    });

    // Invalidate caches
    await cacheInvalidate(`lead:${teamId}:${leadId}`);
    await cacheInvalidate(`leads:${teamId}*`);
    await cacheInvalidate(`pipelines:${teamId}*`);
    await cacheInvalidate(`dashboard:${teamId}*`);

    return NextResponse.json(updated);
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Invalid lead data', details: err.errors },
        { status: 400 }
      );
    }
    return handleApiError(err);
  }
}

// DELETE /api/teams/:teamId/leads/:leadId
export async function DELETE(req, { params }) {
  try {
    const { teamId, leadId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();

    const teamRole = await getTeamRole(teamId, payload.sub);

    const lead = await Lead.findOne({ _id: leadId, teamId }).lean();
    if (!lead) throwNotFound('Lead not found');

    // Non-admin/manager can delete leads they own OR leads in projects they're assigned to
    let assignedProjectIds = [];
    if (teamRole === 'SALES_REP') {
      const assigned = await Project.find({ teamId, 'members.userId': payload.sub }).select('_id').lean();
      assignedProjectIds = assigned.map(p => p._id);
    }
    if (!canAccessLead(lead, payload.sub, teamRole, assignedProjectIds)) {
      throwForbidden('You do not have access to this lead');
    }

    await Lead.deleteOne({ _id: leadId, teamId });

    // Log LEAD_DELETED activity
    await Activity.create({
      teamId,
      userId: payload.sub,
      leadId,
      type: 'LEAD_DELETED',
      description: `Deleted lead "${lead.title}"`,
      metadata: { leadTitle: lead.title },
    });

    // Remove from any pipeline stages
    await (await import('@/models/Pipeline')).default.updateMany(
      { teamId },
      { $pull: { 'stages.$[].leads': { leadId } } }
    );

    // Invalidate caches
    await cacheInvalidate(`lead:${teamId}:${leadId}`);
    await cacheInvalidate(`leads:${teamId}*`);
    await cacheInvalidate(`pipelines:${teamId}*`);
    await cacheInvalidate(`dashboard:${teamId}*`);

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}
