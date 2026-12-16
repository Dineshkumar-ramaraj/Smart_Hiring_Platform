import { prisma } from '../../config/postgres.js';

export const interviewRepository = {
  async create(data) {
    return prisma.$transaction(async (tx) => {
      const interview = await tx.interview.create({
        data,
        include: {
          resume: {
            select: { id: true, originalFileName: true, status: true },
          },
        },
      });

      await tx.userProgress.upsert({
        where: { userId: data.userId },
        update: { totalInterviews: { increment: 1 } },
        create: { userId: data.userId, totalInterviews: 1 },
      });

      return interview;
    });
  },

  async listByUser(
    userId,
    { page = 1, limit = 10, search, role, difficulty, status, from, to } = {}
  ) {
    const skip = (page - 1) * limit;
    const where = {
      userId,
      ...(role ? { jobRole: { contains: role, mode: 'insensitive' } } : {}),
      ...(difficulty ? { difficulty } : {}),
      ...(status ? { status } : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: 'insensitive' } },
              { jobRole: { contains: search, mode: 'insensitive' } },
              { interviewType: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(from || to
        ? {
            createdAt: {
              ...(from ? { gte: new Date(from) } : {}),
              ...(to
                ? {
                    lte: /^\d{4}-\d{2}-\d{2}$/.test(to)
                      ? new Date(`${to}T23:59:59.999Z`)
                      : new Date(to),
                  }
                : {}),
            },
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.interview.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          title: true,
          jobRole: true,
          interviewType: true,
          experienceLevel: true,
          difficulty: true,
          technologies: true,
          duration: true,
          totalQuestions: true,
          interviewMode: true,
          useResume: true,
          status: true,
          currentQuestionOrder: true,
          overallScore: true,
          startedAt: true,
          completedAt: true,
          createdAt: true,
        },
      }),
      prisma.interview.count({ where }),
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
    return prisma.interview.findFirst({
      where: { id, userId },
      include: {
        resume: {
          select: {
            id: true,
            originalFileName: true,
            status: true,
            analysis: true,
            extractedText: true,
          },
        },
        questions: {
          orderBy: { order: 'asc' },
          include: {
            answer: {
              include: {
                evaluation: true,
              },
            },
          },
        },
        codingSubmissions: {
          select: {
            id: true,
            language: true,
            executionStatus: true,
            passedCount: true,
            totalCount: true,
            evaluation: true,
            submittedAt: true,
          },
        },
        report: true,
      },
    });
  },

  async markStarted(id) {
    return prisma.interview.update({
      where: { id },
      data: {
        status: 'IN_PROGRESS',
        startedAt: new Date(),
      },
    });
  },

  async markInterrupted(id) {
    return prisma.interview.update({
      where: { id },
      data: { status: 'INTERRUPTED' },
    });
  },

  async createQuestionAndAdvanceOrder(interviewId, questionPayload) {
    return prisma.$transaction(async (tx) => {
      const created = await tx.interviewQuestion.create({
        data: {
          interviewId,
          question: questionPayload.question,
          category: questionPayload.category,
          difficulty: questionPayload.difficulty,
          questionType: questionPayload.questionType || 'TECHNICAL',
          expectedConcepts: questionPayload.expectedConcepts || [],
          order: questionPayload.order,
          isFollowUp: Boolean(questionPayload.isFollowUp),
          status: 'ASKED',
        },
        include: {
          answer: {
            include: { evaluation: true },
          },
        },
      });

      await tx.interview.update({
        where: { id: interviewId },
        data: { currentQuestionOrder: questionPayload.order },
      });

      return created;
    });
  },

  async findQuestionForInterview(questionId, interviewId) {
    return prisma.interviewQuestion.findFirst({
      where: { id: questionId, interviewId },
      include: {
        answer: {
          include: { evaluation: true },
        },
      },
    });
  },

  async saveAnswer({ questionId, interviewId, userId, answerText, answerMode }) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.interviewAnswer.findUnique({
        where: { questionId },
        include: { evaluation: true },
      });
      if (existing) {
        return { answer: existing, alreadyExisted: true };
      }

      const answer = await tx.interviewAnswer.create({
        data: {
          questionId,
          interviewId,
          userId,
          answerText,
          answerMode,
        },
      });

      await tx.interviewQuestion.update({
        where: { id: questionId },
        data: { status: 'ANSWERED' },
      });

      return { answer, alreadyExisted: false };
    });
  },

  async saveEvaluation(answerId, evaluationData) {
    return prisma.answerEvaluation.upsert({
      where: { answerId },
      update: {
        overallScore: evaluationData.overall_score,
        dimensionScores: evaluationData.dimension_scores,
        strengths: evaluationData.strengths,
        weaknesses: evaluationData.weaknesses,
        missingConcepts: evaluationData.missing_concepts,
        incorrectStatements: evaluationData.incorrect_statements,
        suggestions: evaluationData.suggestions,
        improvedAnswer: evaluationData.improved_answer,
        followUpSuggestions: evaluationData.follow_up_suggestions,
      },
      create: {
        answerId,
        overallScore: evaluationData.overall_score,
        dimensionScores: evaluationData.dimension_scores,
        strengths: evaluationData.strengths,
        weaknesses: evaluationData.weaknesses,
        missingConcepts: evaluationData.missing_concepts,
        incorrectStatements: evaluationData.incorrect_statements,
        suggestions: evaluationData.suggestions,
        improvedAnswer: evaluationData.improved_answer,
        followUpSuggestions: evaluationData.follow_up_suggestions,
      },
    });
  },

  async finishInterview(id, userId, overallScore) {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.interview.update({
        where: { id },
        data: {
          status: 'COMPLETED',
          completedAt: new Date(),
          overallScore,
        },
      });

      const agg = await tx.interview.aggregate({
        where: { userId, status: 'COMPLETED', overallScore: { not: null } },
        _count: { id: true },
        _avg: { overallScore: true },
      });

      await tx.userProgress.upsert({
        where: { userId },
        update: {
          completedInterviews: agg._count.id || 0,
          averageScore: agg._avg.overallScore || 0,
          lastPracticeAt: new Date(),
        },
        create: {
          userId,
          completedInterviews: agg._count.id || 0,
          averageScore: agg._avg.overallScore || 0,
          lastPracticeAt: new Date(),
        },
      });

      return updated;
    });
  },
};
