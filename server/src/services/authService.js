import bcrypt from 'bcrypt';
import { userRepository } from '../repositories/postgres/userRepository.js';
import { AppError } from '../utils/AppError.js';
import {
  generateTokenId,
  parseExpiresInMs,
  signAuthToken,
} from '../utils/jwt.js';

const BCRYPT_ROUNDS = 12;

export const authService = {
  async register({ name, email, password, userAgent, ipAddress }) {
    const existing = await userRepository.findByEmail(email);
    if (existing) {
      throw new AppError('An account with this email already exists', 409);
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = await userRepository.createUserWithDefaults({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      passwordHash,
    });

    const tokenId = generateTokenId();
    const expiresAt = new Date(Date.now() + parseExpiresInMs());
    await userRepository.createSession({
      userId: user.id,
      tokenId,
      userAgent,
      ipAddress,
      expiresAt,
    });

    const token = signAuthToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      tokenId,
    });

    return { user, token };
  },

  async login({ email, password, userAgent, ipAddress }) {
    const userRecord = await userRepository.findByEmail(email);
    if (!userRecord) {
      throw new AppError('Invalid email or password', 401);
    }

    const isValid = await bcrypt.compare(password, userRecord.passwordHash);
    if (!isValid) {
      throw new AppError('Invalid email or password', 401);
    }

    const tokenId = generateTokenId();
    const expiresAt = new Date(Date.now() + parseExpiresInMs());
    await userRepository.createSession({
      userId: userRecord.id,
      tokenId,
      userAgent,
      ipAddress,
      expiresAt,
    });

    const token = signAuthToken({
      userId: userRecord.id,
      email: userRecord.email,
      role: userRecord.role,
      tokenId,
    });

    const user = await userRepository.findByIdWithProfile(userRecord.id);
    return { user, token };
  },

  async logout(tokenId) {
    if (!tokenId) return;
    await userRepository.revokeSessionByTokenId(tokenId);
  },

  async getCurrentUser(userId) {
    const user = await userRepository.findByIdWithProfile(userId);
    if (!user) {
      throw new AppError('Authenticated user no longer exists', 401);
    }
    return user;
  },
};
