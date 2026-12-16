import { prisma } from '../../config/postgres.js';

export const userRepository = {
  async findByEmail(email) {
    return prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      include: {
        profile: true,
        subscription: true,
      },
    });
  },

  async findByIdWithProfile(id) {
    return prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        updatedAt: true,
        profile: true,
        subscription: {
          select: {
            plan: true,
            status: true,
            aiCreditsRemaining: true,
          },
        },
      },
    });
  },

  async createUserWithDefaults({ name, email, passwordHash }) {
    return prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name,
          email: email.toLowerCase(),
          passwordHash,
          profile: {
            create: {
              experienceLevel: 'INTERMEDIATE',
              preferredRoles: [],
              technicalSkills: [],
            },
          },
          subscription: {
            create: {
              plan: 'FREE',
              status: 'ACTIVE',
              aiCreditsRemaining: 50,
            },
          },
          progress: {
            create: {},
          },
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          createdAt: true,
          updatedAt: true,
          profile: true,
          subscription: {
            select: {
              plan: true,
              status: true,
              aiCreditsRemaining: true,
            },
          },
        },
      });
      return user;
    });
  },

  async createSession({ userId, tokenId, userAgent, ipAddress, expiresAt }) {
    return prisma.userSession.create({
      data: {
        userId,
        tokenId,
        userAgent: userAgent || null,
        ipAddress: ipAddress || null,
        expiresAt,
      },
    });
  },

  async findActiveSessionByTokenId(tokenId) {
    return prisma.userSession.findFirst({
      where: {
        tokenId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
    });
  },

  async revokeSessionByTokenId(tokenId) {
    return prisma.userSession.updateMany({
      where: { tokenId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },

  async revokeSessionForUser(sessionId, userId) {
    return prisma.userSession.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },

  async listActiveSessions(userId) {
    return prisma.userSession.findMany({
      where: {
        userId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        tokenId: true,
        userAgent: true,
        ipAddress: true,
        expiresAt: true,
        createdAt: true,
      },
    });
  },

  async updateUserAndProfile(userId, { name, experienceLevel, preferredRoles, technicalSkills, bio, interviewPreferences }) {
    return prisma.$transaction(async (tx) => {
      if (name !== undefined) {
        await tx.user.update({
          where: { id: userId },
          data: { name },
        });
      }

      const profileData = {};
      if (experienceLevel !== undefined) profileData.experienceLevel = experienceLevel;
      if (preferredRoles !== undefined) profileData.preferredRoles = preferredRoles;
      if (technicalSkills !== undefined) profileData.technicalSkills = technicalSkills;
      if (bio !== undefined) profileData.bio = bio;
      if (interviewPreferences !== undefined) profileData.interviewPreferences = interviewPreferences;

      if (Object.keys(profileData).length > 0) {
        await tx.profile.upsert({
          where: { userId },
          update: profileData,
          create: { userId, ...profileData },
        });
      }

      return tx.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          createdAt: true,
          updatedAt: true,
          profile: true,
          subscription: {
            select: {
              plan: true,
              status: true,
              aiCreditsRemaining: true,
            },
          },
        },
      });
    });
  },

  async updatePasswordHash(userId, passwordHash, exceptTokenId = null) {
    return prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash },
      });

      // Revoke other active sessions upon password change
      await tx.userSession.updateMany({
        where: {
          userId,
          revokedAt: null,
          ...(exceptTokenId ? { tokenId: { not: exceptTokenId } } : {}),
        },
        data: { revokedAt: new Date() },
      });
    });
  },

  async findUserPasswordById(userId) {
    return prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true },
    });
  },

  async deleteUserById(userId) {
    return prisma.user.delete({
      where: { id: userId },
    });
  },
};
