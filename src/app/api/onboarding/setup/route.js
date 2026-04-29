import { NextResponse } from 'next/server';
import { z } from 'zod';
import { connectDB } from '@/lib/db';
import { verifyToken } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import Organization from '@/models/Organization';
import Team from '@/models/Team';
import Project from '@/models/Project';
import Pipeline from '@/models/Pipeline';
import { cacheInvalidate } from '@/lib/cache';

const setupSchema = z.object({
  teamName: z.string().trim().min(1, 'Team name is required').max(255),
  projectName: z.string().trim().min(1, 'Project name is required').max(100),
});

export async function POST(req) {
  try {
    const payload = verifyToken(req);
    const body = await req.json();
    const data = setupSchema.parse(body);

    await connectDB();

    // Verify org exists and setup is not already completed
    const org = await Organization.findById(payload.orgId);
    if (!org) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'Organization not found', details: {} },
        { status: 404 }
      );
    }

    if (org.setupCompleted) {
      return NextResponse.json(
        { error: 'CONFLICT', message: 'Organization setup is already completed', details: {} },
        { status: 409 }
      );
    }

    // Create team
    const team = await Team.create({
      organizationId: org._id,
      name: data.teamName,
      members: [{ userId: payload.sub, role: 'ADMIN', joinedAt: new Date() }],
      settings: { autoAddToPipeline: false },
    });

    // Create project under that team
    const project = await Project.create({
      teamId: team._id,
      name: data.projectName,
      description: '',
      status: 'ACTIVE',
      priority: 'MEDIUM',
      members: [{ userId: payload.sub }],
    });

    // Create default pipeline for the project
    await Pipeline.create({
      teamId: team._id,
      projectId: project._id,
      name: 'Pipeline',
      position: 0,
      stages: [
        { name: 'Lead', position: 0, leads: [] },
        { name: 'Contacted', position: 1, leads: [] },
        { name: 'Proposal', position: 2, leads: [] },
        { name: 'Negotiation', position: 3, leads: [] },
        { name: 'Closed', position: 4, leads: [] },
      ],
    });

    // Mark organization setup as completed
    org.setupCompleted = true;
    await org.save();

    // Invalidate cached empty teams for this user
    await cacheInvalidate(`teams:user:${payload.sub}`);
    await cacheInvalidate(`pipelines:${team._id}*`);

    return NextResponse.json(
      {
        message: 'Setup completed successfully',
        teamId: team._id,
        projectId: project._id,
        setupCompleted: true,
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
    if (err.code === 11000) {
      return NextResponse.json(
        { error: 'CONFLICT', message: 'A team or project with this name already exists', details: {} },
        { status: 409 }
      );
    }
    return handleApiError(err);
  }
}
