import { ZodError } from 'zod';
import { AppError } from '../utils/AppError.js';
import { sendError } from '../utils/apiResponse.js';
import { env } from '../config/env.js';

function redactMessage(msg) {
  if (!msg) return '';
  return String(msg)
    .replace(/(sk-[A-Za-z0-9_-]{8,}|AIza[A-Za-z0-9_-]{12,}|Bearer\s+[A-Za-z0-9._-]{8,})/gi, '[REDACTED]')
    .slice(0, 300);
}

function logServerError(err, req, statusCode) {
  if (env.NODE_ENV === 'test') return;
  console.error('[Server Error]', {
    requestId: req?.requestId || null,
    statusCode,
    code: err?.code || null,
    name: err?.name || null,
    path: req?.originalUrl || null,
    method: req?.method || null,
    message: redactMessage(err?.message),
    cause: err?.causeDetail ? redactMessage(err.causeDetail) : undefined,
  });
}

export function notFoundHandler(req, _res, next) {
  next(
    new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, [], {
      code: 'NOT_FOUND',
      retryable: false,
    })
  );
}

export function errorHandler(err, req, res, _next) {
  const requestId = req?.requestId || null;

  if (err instanceof ZodError) {
    const errors = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    return sendError(res, {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      retryable: false,
      requestId,
      message: 'Please check your input and fix the highlighted fields.',
      errors,
    });
  }

  // Body-parser malformed JSON
  if (err instanceof SyntaxError && err?.status === 400 && err?.type === 'entity.parse.failed') {
    return sendError(res, {
      statusCode: 400,
      code: 'INVALID_JSON',
      retryable: false,
      requestId,
      message: 'Request body contains invalid JSON.',
    });
  }

  // Payload too large
  if (err?.type === 'entity.too.large' || err?.status === 413) {
    return sendError(res, {
      statusCode: 413,
      code: 'PAYLOAD_TOO_LARGE',
      retryable: false,
      requestId,
      message: 'Request payload exceeds the maximum allowed size.',
    });
  }

  // Multer upload errors
  if (err?.name === 'MulterError') {
    const msg =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Uploaded file exceeds the maximum allowed size.'
        : 'Invalid file upload request.';
    return sendError(res, {
      statusCode: 400,
      code: err.code || 'UPLOAD_ERROR',
      retryable: false,
      requestId,
      message: msg,
    });
  }

  // JWT errors
  if (err?.name === 'JsonWebTokenError' || err?.name === 'TokenExpiredError' || err?.name === 'NotBeforeError') {
    return sendError(res, {
      statusCode: 401,
      code: err.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN',
      retryable: false,
      requestId,
      message:
        err.name === 'TokenExpiredError'
          ? 'Your session has expired. Please log in again.'
          : 'Invalid authentication token. Please log in again.',
    });
  }

  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      logServerError(err, req, err.statusCode);
    }
    return sendError(res, {
      statusCode: err.statusCode,
      code: err.code,
      retryable: err.retryable,
      requestId,
      message: err.message,
      errors: err.errors,
    });
  }

  logServerError(err, req, 500);

  // Prisma known / initialization errors — never leak raw SQL, table names, or ORM text
  if (err?.code === 'P2002') {
    return sendError(res, {
      statusCode: 409,
      code: 'DUPLICATE_RECORD',
      retryable: false,
      requestId,
      message: 'A record with this value already exists.',
    });
  }

  if (err?.code === 'P2025') {
    return sendError(res, {
      statusCode: 404,
      code: 'NOT_FOUND',
      retryable: false,
      requestId,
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
      code: 'DATABASE_UNAVAILABLE',
      retryable: true,
      requestId,
      message: 'Service is temporarily unavailable. Please try again shortly.',
    });
  }

  return sendError(res, {
    statusCode: 500,
    code: 'INTERNAL_ERROR',
    retryable: false,
    requestId,
    message: 'An unexpected error occurred. Please try again.',
  });
}
