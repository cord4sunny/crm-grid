import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError, throwNotFound, throwValidation } from '@/lib/errors';
import connectDB from '@/lib/db';
import Lead from '@/models/Lead';
import LeadDocument from '@/models/LeadDocument';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'text/csv',
  'image/png',
  'image/jpeg',
  'image/gif',
  'application/zip',
  'application/x-rar-compressed',
  'application/x-zip-compressed',
]);

function getFileType(filename) {
  const ext = filename.split('.').pop()?.toUpperCase() || 'FILE';
  return ext;
}

// GET /api/teams/:teamId/leads/:leadId/documents
export async function GET(req, { params }) {
  try {
    const { teamId, leadId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();

    const lead = await Lead.findOne({ _id: leadId, teamId }).lean();
    if (!lead) throwNotFound('Lead not found');

    const documents = await LeadDocument.find({ leadId, teamId })
      .select('-storageKey') // Never expose storage key to frontend
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json({ documents });
  } catch (err) {
    return handleApiError(err);
  }
}

// POST /api/teams/:teamId/leads/:leadId/documents
// Accepts multipart/form-data with a "file" field
export async function POST(req, { params }) {
  try {
    const { teamId, leadId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();

    const lead = await Lead.findOne({ _id: leadId, teamId }).lean();
    if (!lead) throwNotFound('Lead not found');

    const formData = await req.formData();
    const file = formData.get('file');

    if (!file || typeof file === 'string') {
      throwValidation('No file provided');
    }

    if (file.size > MAX_FILE_SIZE) {
      throwValidation(`File too large. Maximum size is ${MAX_FILE_SIZE / 1024 / 1024}MB`);
    }

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      throwValidation('File type not allowed');
    }

    // Read file as buffer and store as base64 in storageKey
    // This is a simple approach. Swap storageKey for an S3 key when ready.
    const arrayBuffer = await file.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString('base64');
    const storageKey = `data:${file.type};base64,${base64}`;

    const doc = await LeadDocument.create({
      leadId,
      teamId,
      uploadedBy: payload.sub,
      name: file.name,
      storageKey,
      sizeBytes: file.size,
      mimeType: file.type,
      fileType: getFileType(file.name),
    });

    return NextResponse.json(
      {
        document: {
          _id: doc._id,
          name: doc.name,
          sizeBytes: doc.sizeBytes,
          mimeType: doc.mimeType,
          fileType: doc.fileType,
          uploadedBy: doc.uploadedBy,
          createdAt: doc.createdAt,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Invalid data', details: err.errors },
        { status: 400 }
      );
    }
    return handleApiError(err);
  }
}
