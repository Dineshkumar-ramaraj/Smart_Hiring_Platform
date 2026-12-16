import { AUTH_COOKIE_NAME, verifyAuthToken } from '../utils/jwt.js';
import { AppError } from '../utils/AppError.js';
import { userRepository } from '../repositories/postgres/userRepository.js';

export async function requireAuth(req, _res, next) {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME];
    if (!token) {
      throw new AppError('Authentication required', 401);
    }

    let decoded;
    try {
      decoded = verifyAuthToken(token);
    } catch {
      throw new AppError('Invalid or expired session', 401);
    }

    if (!decoded?.sub || !decoded?.jti) {
      throw new AppError('Malformed authentication token', 401);
    }

    const session = await userRepository.findActiveSessionByTokenId(decoded.jti);
    if (!session || session.userId !== decoded.sub) {
      throw new AppError('Session has expired or been revoked', 401);
    }

    req.user = {
      id: decoded.sub,
      email: decoded.email,
      role: decoded.role,
    };
    req.session = {
      id: session.id,
      tokenId: decoded.jti,
    };

    next();
  } catch (error) {
    next(error);
  }
}

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return next(new AppError('You do not have permission to perform this action', 403));
    }
    return next();
  };
}
