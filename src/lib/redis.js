import Redis from 'ioredis';

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

let redis;

if (process.env.NODE_ENV === 'production') {
  redis = new Redis(REDIS_URL);
} else {
  if (!global.__redis) {
    global.__redis = new Redis(REDIS_URL);
  }
  redis = global.__redis;
}

export default redis;
