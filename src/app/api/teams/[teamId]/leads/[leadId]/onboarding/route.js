import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { cacheGet, cacheSet, cacheInvalidate } from '@/lib/cache';
import { handleApiError } from '@/lib/errors';
import connectDB from '@/lib/db';
import OnboardingItem from '@/models/OnboardingItem';
import { z } from 'zod';

const DEFAULT_ONBOARDING_ITEMS = [
  { text: 'Welcome call completed', completed: false, day: 1, position: 0 },
  { text: 'Product catalog received', completed: false, day: 3, position: 1 },
  { text: 'Amazon seller account connected', completed: false, day: 5, position: 2 },
  { text: 'Product listings created & optimized', completed: false, day: 10, position: 3 },
  { text: 'FBA shipment plan created', completed: false, day: 12, position: 4 },
  { text: 'Advertising campaign launched', completed: false, day: 15, position: 5 },
  { text: 'First order received', completed: false, day: 20, position: 6 },
  { text: '30-day review call scheduled', completed: false, day: 25, position: 7 },
  { text: '30-day review completed', completed: false, day: 30, position: 8 },
];

// GET /api/teams/:teamId/leads/:leadId/onboarding
export async function GET(req, { params }) {
  try {
    const { teamId, leadId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const cacheKey = `onboarding:${teamId}:${leadId}`;
    const cached = await cacheGet(cacheKey);
    if (cached) return NextResponse.json(cached);

    await connectDB();

    const items = await OnboardingItem.find({ teamId, leadId })
      .sort({ position: 1 })
      .lean();

    const result = { items };
    await cacheSet(cacheKey, 30, result);

    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}

// POST /api/teams/:teamId/leads/:leadId/onboarding
const createItemSchema = z.object({
  text: z.string().min(1).max(500),
  day: z.number().min(0).optional(),
  completed: z.boolean().optional(),
  initDefaults: z.boolean().optional(),
});

export async function POST(req, { params }) {
  try {
    const { teamId, leadId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const body = await req.json();
    const data = createItemSchema.parse(body);

    await connectDB();

    // If initDefaults is true and no items exist, seed defaults
    if (data.initDefaults) {
      const existingCount = await OnboardingItem.countDocuments({ teamId, leadId });
      if (existingCount === 0) {
        const defaults = DEFAULT_ONBOARDING_ITEMS.map(item => ({
          ...item,
          teamId,
          leadId,
        }));
        await OnboardingItem.insertMany(defaults);
        await cacheInvalidate(`onboarding:${teamId}:${leadId}*`);

        const items = await OnboardingItem.find({ teamId, leadId })
          .sort({ position: 1 })
          .lean();
        return NextResponse.json({ items }, { status: 201 });
      }
    }

    // Get max position
    const lastItem = await OnboardingItem.findOne({ teamId, leadId })
      .sort({ position: -1 })
      .lean();
    const position = lastItem ? lastItem.position + 1 : 0;

    const item = await OnboardingItem.create({
      teamId,
      leadId,
      text: data.text,
      day: data.day || position + 1,
      completed: data.completed || false,
      position,
    });

    await cacheInvalidate(`onboarding:${teamId}:${leadId}*`);

    return NextResponse.json(item.toObject(), { status: 201 });
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Invalid item data', details: err.errors },
        { status: 400 }
      );
    }
    return handleApiError(err);
  }
}
