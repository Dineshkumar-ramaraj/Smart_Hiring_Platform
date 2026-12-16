import { prisma } from '../../config/postgres.js';

export const analyticsRepository = {
  async getInterviewCountsAndAverage(userId) {
    const [totalInterviews, completedAgg] = await Promise.all([
      prisma.interview.count({ where: { userId } }),
      prisma.interview.aggregate({
        where: { userId, status: 'COMPLETED' },
        _count: { id: true },
        _avg: { overallScore: true },
      }),
    ]);

    return {
      totalInterviews,
      completedInterviews: completedAgg._count.id || 0,
      averageScore: completedAgg._avg.overallScore
        ? Number(completedAgg._avg.overallScore.toFixed(1))
        : 0,
    };
  },

  async getCodingAccuracyStats(userId) {
    const [totalSubmissions, acceptedSubmissions] = await Promise.all([
      prisma.codingSubmission.count({ where: { userId } }),
      prisma.codingSubmission.count({
        where: { userId, executionStatus: 'ACCEPTED' },
      }),
    ]);

    return {
      totalSubmissions,
      acceptedSubmissions,
      codingAccuracy:
        totalSubmissions > 0
          ? Number(((acceptedSubmissions / totalSubmissions) * 100).toFixed(1))
          : 0,
    };
  },

  async getLatestResume(userId) {
    return prisma.resume.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        originalFileName: true,
        status: true,
        analysis: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  },

  async getRecentInterviews(userId, limit = 5) {
    return prisma.interview.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: {
        id: true,
        title: true,
        jobRole: true,
        interviewType: true,
        difficulty: true,
        status: true,
        overallScore: true,
        totalQuestions: true,
        createdAt: true,
        completedAt: true,
      },
    });
  },

  async getCompletedInterviewsTrend(userId, limit = 20) {
    return prisma.interview.findMany({
      where: { userId, status: 'COMPLETED', overallScore: { not: null } },
      orderBy: { completedAt: 'asc' },
      take: limit,
      select: {
        id: true,
        title: true,
        jobRole: true,
        difficulty: true,
        overallScore: true,
        completedAt: true,
        createdAt: true,
      },
    });
  },

  async getEvaluationsWithQuestions(userId) {
    return prisma.answerEvaluation.findMany({
      where: {
        answer: { userId },
      },
      select: {
        overallScore: true,
        missingConcepts: true,
        strengths: true,
        weaknesses: true,
        answer: {
          select: {
            question: {
              select: {
                category: true,
                difficulty: true,
              },
            },
          },
        },
      },
    });
  },

  async getLatestReports(userId, limit = 5) {
    return prisma.interviewReport.findMany({
      where: { userId },
      orderBy: { generatedAt: 'desc' },
      take: limit,
      select: {
        id: true,
        interviewId: true,
        overallScore: true,
        strengths: true,
        weaknesses: true,
        missingConcepts: true,
        recommendations: true,
        recommendedTopics: true,
        generatedAt: true,
      },
    });
  },

  async getUserDifficultyStats(userId) {
    return prisma.interview.groupBy({
      by: ['difficulty'],
      where: { userId, status: 'COMPLETED' },
      _count: { id: true },
      _avg: { overallScore: true },
    });
  },
};
