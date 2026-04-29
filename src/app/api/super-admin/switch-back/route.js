import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import { connectDB } from '@/lib/db';
import { handleApiError } from '@/lib/errors';
import User from '@/models/User';

const JWT_PUBLIC_KEY = (process.env.JWT_PUBLIC_KEY || '').replace(/\\n/g, '\n');

export async function POST(req) {
  try {
    const cookieHeader = req.cookies.get('superAdminToken');
    const superToken = cookieHeader?.value;

    if (!superToken) {
      return NextResponse.json(
        { error: 'UNAUTHORIZED', message: 'No super admin session found', details: {} },
        { status: 401 }
      );
    }

    let payload;
    try {
      payload = jwt.verify(superToken, JWT_PUBLIC_KEY, { algorithms: ['RS256'] });
    } catch {
      return NextResponse.json(
        { error: 'UNAUTHORIZED', message: 'Invalid super admin token', details: {} },
        { status: 401 }
      );
    }

    await connectDB();
    const user = await User.findById(payload.sub).select('isSuperAdmin').lean();
    if (!user || !user.isSuperAdmin) {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Super admin access required', details: {} },
        { status: 403 }
      );
    }

    const isProduction = process.env.NODE_ENV === 'production';
    const response = NextResponse.json({
      accessToken: superToken,
    });

    response.cookies.set('superAdminToken', '', {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    });

    response.cookies.set('superAdminSwitchedOrgId', '', {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    });

    return response;
  } catch (err) {
    return handleApiError(err);
  }
}
