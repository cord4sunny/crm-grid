import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError, throwNotFound } from '@/lib/errors';
import connectDB from '@/lib/db';
import Lead from '@/models/Lead';
import LeadDocument from '@/models/LeadDocument';

// GET /api/teams/:teamId/leads/:leadId/documents/:documentId
// Returns the file as a downloadable response
export async function GET(req, { params }) {
  try {
    const { teamId, leadId, documentId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();

    const lead = await Lead.findOne({ _id: leadId, teamId }).lean();
    if (!lead) throwNotFound('Lead not found');

    const doc = await LeadDocument.findOne({ _id: documentId, leadId, teamId }).lean();
    if (!doc) throwNotFound('Document not found');

    // storageKey is a data URI: "data:<mimeType>;base64,<data>"
    const [header, base64Data] = doc.storageKey.split(',');
    const buffer = Buffer.from(base64Data, 'base64');

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': doc.mimeType,
        'Content-Disposition': `attachment; filename="${encodeURIComponent(doc.name)}"`,
        'Content-Length': String(buffer.length),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

// DELETE /api/teams/:teamId/leads/:leadId/documents/:documentId
export async function DELETE(req, { params }) {
  try {
    const { teamId, leadId, documentId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();

    const lead = await Lead.findOne({ _id: leadId, teamId }).lean();
    if (!lead) throwNotFound('Lead not found');

    const doc = await LeadDocument.findOneAndDelete({ _id: documentId, leadId, teamId });
    if (!doc) throwNotFound('Document not found');

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}
