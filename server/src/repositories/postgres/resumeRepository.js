import { prisma } from '../../config/postgres.js';

export const resumeRepository = {
  async create({ userId, originalFileName, storageKey, mimeType, fileSize, extractedText }) {
    return prisma.resume.create({
      data: {
        userId,
        originalFileName,
        storageKey,
        mimeType,
        fileSize,
        extractedText,
        status: 'UPLOADED',
      },
      select: {
        id: true,
        userId: true,
        originalFileName: true,
        mimeType: true,
        fileSize: true,
        extractedText: true,
        analysis: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  },

  async listByUser(userId, { page = 1, limit = 10 } = {}) {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      prisma.resume.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          originalFileName: true,
          mimeType: true,
          fileSize: true,
          analysis: true,
          status: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      prisma.resume.count({ where: { userId } }),
    ]);

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  },

  async findByIdForUser(id, userId) {
    return prisma.resume.findFirst({
      where: { id, userId },
    });
  },

  async updateStatusAndAnalysis(id, { status, analysis }) {
    return prisma.resume.update({
      where: { id },
      data: {
        status,
        ...(analysis !== undefined ? { analysis } : {}),
      },
      select: {
        id: true,
        userId: true,
        originalFileName: true,
        mimeType: true,
        fileSize: true,
        extractedText: true,
        analysis: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  },

  async replaceFile(id, { originalFileName, storageKey, mimeType, fileSize, extractedText }) {
    return prisma.resume.update({
      where: { id },
      data: {
        originalFileName,
        storageKey,
        mimeType,
        fileSize,
        extractedText,
        analysis: null,
        status: 'UPLOADED',
      },
      select: {
        id: true,
        userId: true,
        originalFileName: true,
        mimeType: true,
        fileSize: true,
        extractedText: true,
        analysis: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  },

  async deleteById(id) {
    return prisma.resume.delete({
      where: { id },
    });
  },
};
