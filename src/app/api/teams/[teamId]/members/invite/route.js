import { NextResponse } from 'next/server';
import { z } from 'zod';
import { connectDB } from '@/lib/db';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { cacheInvalidate } from '@/lib/cache';
import Team from '@/models/Team';
import User from '@/models/User';
import Organization from '@/models/Organization';

const inviteSchema = z.object({
  email: z.string().email('Invalid email').toLowerCase().trim(),
  role: z.enum(['ADMIN', 'MANAGER', 'SALES_REP']),
});

export async function POST(req, { params }) {
  try {
    const payload = verifyToken(req);
    const { teamId } = await params;
    assertTeamAccess(payload, teamId);

    await connectDB();
    const team = await Team.findById(teamId).lean();
    if (!team) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'Team not found', details: {} },
        { status: 404 }
      );
    }

    const requester = team.members.find((m) => m.userId.toString() === payload.sub);
    if (!requester || !['ADMIN', 'MANAGER'].includes(requester.role)) {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Only ADMIN or MANAGER can invite members', details: {} },
        { status: 403 }
      );
    }

    const body = await req.json();
    const data = inviteSchema.parse(body);

    // Check if user already in team
    let user = await User.findOne({ email: data.email }).lean();
    if (user) {
      const alreadyMember = team.members.some(
        (m) => m.userId.toString() === user._id.toString()
      );
      if (alreadyMember) {
        return NextResponse.json(
          { error: 'CONFLICT', message: 'User is already a member of this team', details: {} },
          { status: 409 }
        );
      }
    } else {
      // Create user in same org with a temporary password
      user = await User.create({
        organizationId: team.organizationId,
        firstName: data.email.split('@')[0],
        lastName: '',
        email: data.email,
        passwordHash: `temp_${Date.now()}`,
        role: 'SALES_REP',
      });
    }

    // Add to team
    await Team.findByIdAndUpdate(teamId, {
      $push: { members: { userId: user._id, role: data.role, joinedAt: new Date() } },
    });

    // Send invite email
    if (process.env.RESEND_API_KEY) {
      try {
        const org = await Organization.findById(team.organizationId).lean();
        const { Resend } = await import('resend');
        const resend = new Resend(process.env.RESEND_API_KEY);
        const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
        await resend.emails.send({
          from: process.env.EMAIL_FROM || 'noreply@crmgrid.com',
          to: data.email,
          subject: `Join ${org?.name || 'our team'} on CRM Grid`,
          html: `
            <h2>You've been invited!</h2>
            <p>You've been invited to join <strong>${team.name}</strong> on CRM Grid.</p>
            <a href="${APP_URL}">Click here to get started</a>
          `,
        });
      } catch (emailErr) {
        console.error('Failed to send invite email:', emailErr.message);
      }
    }

    await cacheInvalidate(`team:members:${teamId}`);
    await cacheInvalidate(`team:${teamId}`);
    await cacheInvalidate(`teams:user:${user._id}`);

    return NextResponse.json(
      {
        success: true,
        message: `Invite sent to ${data.email}`,
        userId: user._id,
        role: data.role,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Validation failed', details: err.errors },
        { status: 400 }
      );
    }
    return handleApiError(err);
  }
}
