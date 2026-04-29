import { NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import { handleApiError } from '@/lib/errors';
import User from '@/models/User';

// DELETE /api/org/members/:userId — remove member from org
export async function DELETE(req, { params }) {
  try {
    const payload = verifyToken(req);
    const { userId } = await params;

    if (payload.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Only admins can remove members' },
        { status: 403 }
      );
    }

    if (payload.sub === userId) {
      return NextResponse.json(
        { error: 'BAD_REQUEST', message: 'You cannot remove yourself' },
        { status: 400 }
      );
    }

    await connectDB();

    const member = await User.findOne({ _id: userId, organizationId: payload.orgId });
    if (!member) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'Member not found in your organization' },
        { status: 404 }
      );
    }

    await User.deleteOne({ _id: userId });

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}
