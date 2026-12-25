import { prisma } from '../../config/postgres.js';
import { DEFAULT_CODING_PROBLEMS } from '../../prisma/seedCodingProblems.js';

export const codingRepository = {
  async ensureSeeded() {
    const count = await prisma.codingProblem.count();
    if (count > 0) return;

    for (const problem of DEFAULT_CODING_PROBLEMS) {
      await prisma.codingProblem.upsert({
        where: { slug: problem.slug },
        update: {},
        create: problem,
      });
    }
  },

  async listProblems({ page = 1, limit = 12, difficulty, category, search } = {}) {
    await this.ensureSeeded();
    const skip = (page - 1) * limit;
    const where = {
      ...(difficulty ? { difficulty } : {}),
      ...(category ? { category: { contains: category, mode: 'insensitive' } } : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: 'insensitive' } },
              { category: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.codingProblem.findMany({
        where,
        orderBy: [{ difficulty: 'asc' }, { title: 'asc' }],
        skip,
        take: limit,
        select: {
          id: true,
          slug: true,
          title: true,
          difficulty: true,
          category: true,
          supportedLanguages: true,
          constraints: true,
          createdAt: true,
        },
      }),
      prisma.codingProblem.count({ where }),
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

  async findPublicProblemById(id) {
    return prisma.codingProblem.findUnique({
      where: { id },
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        difficulty: true,
        category: true,
        supportedLanguages: true,
        sampleTestCases: true,
        constraints: true,
        starterCode: true,
        createdAt: true,
      },
    });
  },

  async findProblemWithAllTestsById(id) {
    return prisma.codingProblem.findUnique({
      where: { id },
    });
  },

  async createProblem(data) {
    return prisma.codingProblem.create({
      data,
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        difficulty: true,
        category: true,
        supportedLanguages: true,
        sampleTestCases: true,
        constraints: true,
        starterCode: true,
        createdAt: true,
      },
    });
  },

  async createSubmissionWithResults({
    userId,
    problemId,
    interviewId = null,
    language,
    sourceCode,
    executionStatus,
    passedCount,
    totalCount,
    testResults,
  }) {
    return prisma.$transaction(async (tx) => {
      const submission = await tx.codingSubmission.create({
        data: {
          userId,
          problemId,
          interviewId,
          language,
          sourceCode,
          executionStatus,
          passedCount,
          totalCount,
          testResults: {
            create: testResults.map((tr) => ({
              testCaseIndex: tr.testCaseIndex,
              isHidden: tr.isHidden,
              status: tr.status,
              stdout: tr.isHidden ? null : tr.stdout,
              stderr: tr.isHidden ? null : tr.stderr,
              compileOutput: tr.compileOutput || null,
              executionTime: tr.executionTime,
              memoryUsed: tr.memoryUsed,
              passed: tr.passed,
            })),
          },
        },
        include: {
          testResults: {
            orderBy: { testCaseIndex: 'asc' },
          },
        },
      });

      await tx.userProgress.upsert({
        where: { userId },
        update: {
          codingSubmissionsCount: { increment: 1 },
          ...(executionStatus === 'ACCEPTED' ? { codingPassedCount: { increment: 1 } } : {}),
          lastPracticeAt: new Date(),
        },
        create: {
          userId,
          codingSubmissionsCount: 1,
          codingPassedCount: executionStatus === 'ACCEPTED' ? 1 : 0,
          lastPracticeAt: new Date(),
        },
      });

      return submission;
    });
  },

  async saveSubmissionReview(submissionId, evaluation) {
    return prisma.codingSubmission.update({
      where: { id: submissionId },
      data: { evaluation },
      include: {
        testResults: {
          orderBy: { testCaseIndex: 'asc' },
        },
      },
    });
  },

  async findSubmissionByIdForUser(id, userId) {
    return prisma.codingSubmission.findFirst({
      where: { id, userId },
      include: {
        problem: {
          select: { id: true, title: true, difficulty: true, category: true },
        },
        testResults: {
          orderBy: { testCaseIndex: 'asc' },
        },
      },
    });
  },
};
