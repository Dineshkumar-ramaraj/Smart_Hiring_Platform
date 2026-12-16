import bcrypt from 'bcrypt';
import { userRepository } from '../repositories/postgres/userRepository.js';
import { AppError } from '../utils/AppError.js';

const BCRYPT_ROUNDS = 12;

export const profileService = {
  async getProfile(userId, currentTokenId = null) {
    const [user, sessions] = await Promise.all([
      userRepository.findByIdWithProfile(userId),
      userRepository.listActiveSessions(userId),
    ]);

    if (!user) {
      throw new AppError('User not found', 404);
    }

    return {
      user,
      sessions: sessions.map((session) => ({
        id: session.id,
        userAgent: session.userAgent,
        ipAddress: session.ipAddress,
        expiresAt: session.expiresAt,
        createdAt: session.createdAt,
        isCurrent: session.tokenId === currentTokenId,
      })),
    };
  },

  async updateProfile(userId, payload) {
    return userRepository.updateUserAndProfile(userId, payload);
  },

  async changePassword(userId, { currentPassword, newPassword }, currentTokenId = null) {
    const record = await userRepository.findUserPasswordById(userId);
    if (!record) {
      throw new AppError('User not found', 404);
    }

    const matches = await bcrypt.compare(currentPassword, record.passwordHash);
    if (!matches) {
      throw new AppError('Current password is incorrect', 400);
    }

    if (currentPassword === newPassword) {
      throw new AppError('New password must be different from current password', 400);
    }

    const newHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    await userRepository.updatePasswordHash(userId, newHash, currentTokenId);
  },

  async revokeSession(userId, sessionId) {
    const result = await userRepository.revokeSessionForUser(sessionId, userId);
    if (result.count === 0) {
      throw new AppError('Active session not found', 404);
    }
  },

  async deleteAccount(userId) {
    await userRepository.deleteUserById(userId);
  },
};
