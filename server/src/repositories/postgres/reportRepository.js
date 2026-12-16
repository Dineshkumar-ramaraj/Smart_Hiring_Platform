import { prisma } from '../../config/postgres.js';

export const reportRepository = {
  async findByInterviewIdForUser(interviewId, userId) {
    return prisma.interviewReport.findFirst({
      where: { interviewId, userId },
    });
  },

  async upsertReport({
    userId,
    interviewId,
    overallScore,
    categoryScores,
    strengths,
    weaknesses,
    missingConcepts,
    recommendations,
    recommendedTopics,
    learningRoadmap,
    summary,
  }) {
    return prisma.interviewReport.upsert({
      where: { interviewId },
      update: {
        overallScore,
        categoryScores,
        strengths,
        weaknesses,
        missingConcepts,
        recommendations,
        recommendedTopics,
        learningRoadmap,
        summary,
      },
      create: {
        userId,
        interviewId,
        overallScore,
        categoryScores,
        strengths,
        weaknesses,
        missingConcepts,
        recommendations,
        recommendedTopics,
        learningRoadmap,
        summary,
      },
    });
  },
};
