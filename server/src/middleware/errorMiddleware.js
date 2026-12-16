import { ZodError } from 'zod';
import { AppError } from '../utils/AppError.js';
import { sendError } from '../utils/apiResponse.js';
import { env } from '../config/env.js';

export function notFoundHandler(req, res, next) {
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
      message: 'Validation failed',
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

  // Prisma known errors
  if (err?.code === 'P2002') {
    return sendError(res, {
      statusCode: 409,
      message: 'A record with this value already exists',
    });
  }

  if (err?.code === 'P2025') {
    return sendError(res, {
      statusCode: 404,
      message: 'Requested record was not found',
    });
  }

  if (env.NODE_ENV !== 'test') {
    console.error('[Error]', {
      message: err.message,
      path: req.originalUrl,
      method: req.method,
    });
  }

  return sendError(res, {
    statusCode: err.statusCode || 500,
    message: env.NODE_ENV === 'production' ? 'Internal server error' : err.message || 'Internal server error',
  });
}
