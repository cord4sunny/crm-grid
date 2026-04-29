import jwt from 'jsonwebtoken';

const JWT_PUBLIC_KEY = (process.env.JWT_PUBLIC_KEY || '').replace(/\\n/g, '\n');
const JWT_PRIVATE_KEY = (process.env.JWT_PRIVATE_KEY || '').replace(/\\n/g, '\n');
const JWT_ACCESS_TTL = parseInt(process.env.JWT_ACCESS_TTL || '900', 10);

export function signAccessToken(payload) {
  return jwt.sign(payload, JWT_PRIVATE_KEY, {
    algorithm: 'RS256',
    expiresIn: JWT_ACCESS_TTL,
  });
}

export function verifyToken(req) {
  const authHeader = req.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw { status: 401, error: 'UNAUTHORIZED', message: 'Missing or invalid authorization header' };
  }

  const token = authHeader.split(' ')[1];
  try {
    const payload = jwt.verify(token, JWT_PUBLIC_KEY, { algorithms: ['RS256'] });
    return payload;
  } catch (err) {
    throw { status: 401, error: 'UNAUTHORIZED', message: 'Invalid or expired access token' };
  }
}

export function assertTeamAccess(payload, teamId) {
  if (payload.isSuperAdmin) return;
  if (!payload.teamIds || !payload.teamIds.includes(teamId)) {
    throw { status: 403, error: 'FORBIDDEN', message: 'You do not have access to this team' };
  }
}
