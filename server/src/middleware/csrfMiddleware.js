import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Verifies Origin / Referer on state-changing requests when provided by browsers,
 * pairing with SameSite=Lax httpOnly cookies to mitigate CSRF attacks.
 */
export function csrfProtection(req, _res, next) {
  if (!STATE_CHANGING_METHODS.has(req.method)) {
    return next();
  }

  const origin = req.get('origin');
  const referer = req.get('referer');

  if (origin && origin !== env.CLIENT_URL) {
    return next(new AppError('CSRF validation failed: invalid origin', 403));
  }

  if (!origin && referer) {
    try {
      const refererOrigin = new URL(referer).origin;
      if (refererOrigin !== env.CLIENT_URL) {
        return next(new AppError('CSRF validation failed: invalid referer', 403));
      }
    } catch {
      return next(new AppError('CSRF validation failed: malformed referer', 403));
    }
  }

  return next();
}
