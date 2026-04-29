import { NextResponse } from 'next/server';

export class AppError extends Error {
  constructor(status, error, message, details = {}) {
    super(message);
    this.status = status;
    this.error = error;
    this.details = details;
  }
}

export function throwUnauthorized(message = 'Unauthorized') {
  throw new AppError(401, 'UNAUTHORIZED', message);
}

export function throwForbidden(message = 'Forbidden') {
  throw new AppError(403, 'FORBIDDEN', message);
}

export function throwNotFound(message = 'Resource not found') {
  throw new AppError(404, 'NOT_FOUND', message);
}

export function throwValidation(message = 'Validation failed', details = {}) {
  throw new AppError(400, 'VALIDATION_ERROR', message, details);
}

export function throwConflict(message = 'Conflict') {
  throw new AppError(409, 'CONFLICT', message);
}

export function handleApiError(err) {
  if (err instanceof AppError) {
    return NextResponse.json(
      { error: err.error, message: err.message, details: err.details },
      { status: err.status }
    );
  }

  if (err.status && err.error) {
    return NextResponse.json(
      { error: err.error, message: err.message, details: err.details || {} },
      { status: err.status }
    );
  }

  console.error(JSON.stringify({
    level: 'error',
    error: 'INTERNAL_ERROR',
    message: err.message || 'An unexpected error occurred',
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
    timestamp: new Date().toISOString(),
  }));
  return NextResponse.json(
    { error: 'INTERNAL_ERROR', message: 'An unexpected error occurred', details: {} },
    { status: 500 }
  );
}
