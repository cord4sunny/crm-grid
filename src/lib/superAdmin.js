import { verifyToken } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import User from '@/models/User';

export async function verifySuperAdmin(req) {
  const payload = verifyToken(req);

  await connectDB();
  const user = await User.findById(payload.sub).select('isSuperAdmin').lean();

  if (!user || !user.isSuperAdmin) {
    throw { status: 403, error: 'FORBIDDEN', message: 'Super admin access required' };
  }

  return { ...payload, isSuperAdmin: true };
}
