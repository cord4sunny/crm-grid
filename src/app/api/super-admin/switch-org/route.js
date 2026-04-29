import { NextResponse } from 'next/server';
import { z } from 'zod';
import { connectDB } from '@/lib/db';
import { verifySuperAdmin } from '@/lib/superAdmin';
import { signAccessToken } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import Organization from '@/models/Organization';
import Team from '@/models/Team';

const switchSchema = z.object({
  orgId: z.string().min(1, 'Organization ID is required'),
});

export async function POST(req) {
  try {
    const payload = await verifySuperAdmin(req);
    const body = await req.json();
    const data = switchSchema.parse(body);

    await connectDB();

    const org = await Organization.findById(data.orgId).lean();
    if (!org) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'Organization not found', details: {} },
        { status: 404 }
      );
    }

    const teams = await Team.find({ organizationId: data.orgId }).lean();
    const teamIds = teams.map((t) => t._id.toString());

    const orgAccessToken = signAccessToken({
      sub: payload.sub,
      email: payload.email,
      orgId: data.orgId,
      teamIds,
      role: 'ADMIN',
      isSuperAdmin: true,
      switchedOrg: true,
    });

    const superAdminToken = signAccessToken({
      sub: payload.sub,
      email: payload.email,
      orgId: payload.orgId,
      teamIds: payload.teamIds,
      role: payload.role,
      isSuperAdmin: true,
    });

    const isProduction = process.env.NODE_ENV === 'production';
    const response = NextResponse.json({
      accessToken: orgAccessToken,
      organization: {
        id: org._id.toString(),
        name: org.name,
      },
    });

    response.cookies.set('superAdminToken', superAdminToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'lax',
      path: '/',
      maxAge: 3600,
    });

    response.cookies.set('superAdminSwitchedOrgId', data.orgId, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'lax',
      path: '/',
      maxAge: 3600,
    });

    return response;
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
