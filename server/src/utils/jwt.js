import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { env } from '../config/env.js';

export const AUTH_COOKIE_NAME = 'amp_access_token';

export function generateTokenId() {
  return crypto.randomUUID();
}

export function signAuthToken({ userId, email, role, tokenId }) {
  return jwt.sign(
    {
      sub: userId,
      email,
      role,
      jti: tokenId,
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );
}

export function verifyAuthToken(token) {
  return jwt.verify(token, env.JWT_SECRET);
}

export function parseExpiresInMs(expiresIn = env.JWT_EXPIRES_IN) {
  const match = /^(\d+)([smhd])$/.exec(String(expiresIn).trim());
  if (!match) return 7 * 24 * 60 * 60 * 1000;
  const value = Number(match[1]);
  const unit = match[2];
  const multipliers = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return value * multipliers[unit];
}

export function getAuthCookieOptions() {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: parseExpiresInMs(env.JWT_EXPIRES_IN),
  };
}
