import { ZodError } from 'zod';
import { AppError } from '../utils/AppError.js';
import { sendError } from '../utils/apiResponse.js';
import { env } from '../config/env.js';

export function notFoundHandler(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    const errors = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    return sendError(res, {
      statusCode: 400,
      message: 'Please check your input and fix the highlighted fields.',
      errors,
    });
  }

  if (err instanceof AppError) {
    return sendError(res, {
      statusCode: err.statusCode,
      message: err.message,
      errors: err.errors,
    });
  }

  if (env.NODE_ENV !== 'test') {
    console.error('[Server Error]', {
      name: err?.name,
      code: err?.code,
      message: err?.message,
      path: req.originalUrl,
      method: req.method,
    });
  }

  // Prisma known / initialization errors — never leak raw SQL, table names, or ORM text
  if (err?.code === 'P2002') {
    return sendError(res, {
      statusCode: 409,
      message: 'A record with this value already exists.',
    });
  }

  if (err?.code === 'P2025') {
    return sendError(res, {
      statusCode: 404,
      message: 'Requested record was not found.',
    });
  }

  if (
    err?.code === 'P2021' ||
    err?.code === 'P2022' ||
    err?.code === 'P1001' ||
    err?.code === 'P1002' ||
    err?.name?.startsWith('PrismaClient')
  ) {
    return sendError(res, {
      statusCode: 503,
      message: 'Service is temporarily unavailable. Please try again shortly.',
    });
  }

  return sendError(res, {
    statusCode: 500,
    message: 'An unexpected error occurred. Please try again.',
  });
}
