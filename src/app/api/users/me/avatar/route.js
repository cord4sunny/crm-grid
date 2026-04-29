import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyToken } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { nanoid } from 'nanoid';

const avatarSchema = z.object({
  filename: z.string().min(1).max(255),
  mimeType: z.string().regex(/^image\/(jpeg|png|webp|gif)$/),
});

export async function POST(req) {
  try {
    const payload = verifyToken(req);
    const body = await req.json();
    const data = avatarSchema.parse(body);

    const ext = data.filename.split('.').pop() || 'png';
    const key = `avatars/${payload.sub}/${nanoid()}.${ext}`;

    const s3 = new S3Client({
      region: process.env.AWS_REGION || 'us-east-1',
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      },
    });

    const command = new PutObjectCommand({
      Bucket: process.env.S3_BUCKET,
      Key: key,
      ContentType: data.mimeType,
    });

    const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 300 });
    const cdnUrl = process.env.CDN_URL || `https://${process.env.S3_BUCKET}.s3.amazonaws.com`;
    const publicUrl = `${cdnUrl}/${key}`;

    return NextResponse.json({ uploadUrl, key, publicUrl });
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
