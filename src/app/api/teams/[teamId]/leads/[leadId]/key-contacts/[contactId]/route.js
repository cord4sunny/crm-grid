import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError, throwNotFound } from '@/lib/errors';
import connectDB from '@/lib/db';
import Lead from '@/models/Lead';
import KeyContact from '@/models/KeyContact';
import { z } from 'zod';

const updateSchema = z.object({
  name: z.string().trim().max(100).optional(),
  phone: z.string().trim().max(50).optional(),
});

// PATCH /api/teams/:teamId/leads/:leadId/key-contacts/:contactId
export async function PATCH(req, { params }) {
  try {
    const { teamId, leadId, contactId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();

    const lead = await Lead.findOne({ _id: leadId, teamId }).lean();
    if (!lead) throwNotFound('Lead not found');

    const body = await req.json();
    const data = updateSchema.parse(body);

    const contact = await KeyContact.findOneAndUpdate(
      { _id: contactId, leadId, teamId },
      { $set: data },
      { new: true }
    );
    if (!contact) throwNotFound('Contact not found');

    return NextResponse.json({ contact });
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json({ error: 'VALIDATION_ERROR', message: 'Invalid data' }, { status: 400 });
    }
    return handleApiError(err);
  }
}

// DELETE /api/teams/:teamId/leads/:leadId/key-contacts/:contactId
export async function DELETE(req, { params }) {
  try {
    const { teamId, leadId, contactId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();

    const lead = await Lead.findOne({ _id: leadId, teamId }).lean();
    if (!lead) throwNotFound('Lead not found');

    const contact = await KeyContact.findOneAndDelete({ _id: contactId, leadId, teamId });
    if (!contact) throwNotFound('Contact not found');

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}
