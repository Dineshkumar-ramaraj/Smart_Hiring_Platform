import { analyticsRepository } from '../repositories/postgres/analyticsRepository.js';

function aggregateCategoryStats(evaluations) {
  const buckets = new Map();

  for (const item of evaluations) {
    const category = item.answer?.question?.category || 'General';
    const current = buckets.get(category) || { total: 0, count: 0 };
    current.total += item.overallScore;
    current.count += 1;
    buckets.set(category, current);
  }

  return Array.from(buckets.entries()).map(([category, stats]) => ({
    category,
    averageScore: Number((stats.total / stats.count).toFixed(1)),
    attempts: stats.count,
  }));
}

function deriveSkillInsights(evaluations, reports, latestResume) {
  const categoryStats = aggregateCategoryStats(evaluations).sort(
    (a, b) => b.averageScore - a.averageScore
  );

  const strongAreas = categoryStats
    .filter((item) => item.averageScore >= 75)
    .slice(0, 5)
    .map((item) => ({ name: item.category, score: item.averageScore }));

  const weakAreas = categoryStats
    .filter((item) => item.averageScore < 70)
    .sort((a, b) => a.averageScore - b.averageScore)
    .slice(0, 5)
    .map((item) => ({ name: item.category, score: item.averageScore }));

  const missingConceptCounts = new Map();
  for (const evaluation of evaluations) {
    for (const concept of evaluation.missingConcepts || []) {
      missingConceptCounts.set(concept, (missingConceptCounts.get(concept) || 0) + 1);
    }
  }

  const missingConcepts = Array.from(missingConceptCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([concept, occurrences]) => ({ concept, occurrences }));

  const recommendationSet = new Set();
  for (const report of reports) {
    for (const topic of report.recommendedTopics || []) {
      recommendationSet.add(topic);
    }
    if (Array.isArray(report.recommendations)) {
      for (const rec of report.recommendations) {
        if (typeof rec === 'string') recommendationSet.add(rec);
        else if (rec?.title) recommendationSet.add(rec.title);
      }
    }
  }

  const resumeMissingSkills = latestResume?.analysis?.missing_skills || [];
  for (const skill of resumeMissingSkills) {
    if (typeof skill === 'string') recommendationSet.add(`Practice ${skill}`);
  }

  return {
    skillPerformance: categoryStats,
    strongAreas,
    weakAreas,
    missingConcepts,
    learningRecommendations: Array.from(recommendationSet).slice(0, 8),
  };
}

export const analyticsService = {
  async getOverview(userId) {
    const [interviewStats, codingStats, latestResume, recentInterviews, evaluations, reports, trend] =
      await Promise.all([
        analyticsRepository.getInterviewCountsAndAverage(userId),
        analyticsRepository.getCodingAccuracyStats(userId),
        analyticsRepository.getLatestResume(userId),
        analyticsRepository.getRecentInterviews(userId, 5),
        analyticsRepository.getEvaluationsWithQuestions(userId),
        analyticsRepository.getLatestReports(userId, 3),
        analyticsRepository.getCompletedInterviewsTrend(userId, 10),
      ]);

    const insights = deriveSkillInsights(evaluations, reports, latestResume);

    return {
      summary: {
        totalInterviews: interviewStats.totalInterviews,
        completedInterviews: interviewStats.completedInterviews,
        averageScore: interviewStats.averageScore,
        codingAccuracy: codingStats.codingAccuracy,
        codingTotalSubmissions: codingStats.totalSubmissions,
        codingAcceptedSubmissions: codingStats.acceptedSubmissions,
        resumeStatus: latestResume
          ? {
              id: latestResume.id,
              fileName: latestResume.originalFileName,
              status: latestResume.status,
              updatedAt: latestResume.updatedAt,
            }
          : null,
      },
      recentInterviews,
      scoreTrend: trend.map((item) => ({
        id: item.id,
        label: item.title,
        score: Number((item.overallScore || 0).toFixed(1)),
        date: (item.completedAt || item.createdAt).toISOString().slice(0, 10),
      })),
      skillPerformance: insights.skillPerformance,
      strongAreas: insights.strongAreas,
      weakAreas: insights.weakAreas,
      learningRecommendations: insights.learningRecommendations,
    };
  },

  async getPerformance(userId) {
    const [trend, evaluations, difficultyRows] = await Promise.all([
      analyticsRepository.getCompletedInterviewsTrend(userId, 25),
      analyticsRepository.getEvaluationsWithQuestions(userId),
      analyticsRepository.getUserDifficultyStats(userId),
    ]);

    return {
      scoreTrend: trend.map((item) => ({
        id: item.id,
        title: item.title,
        jobRole: item.jobRole,
        difficulty: item.difficulty,
        score: Number((item.overallScore || 0).toFixed(1)),
        date: (item.completedAt || item.createdAt).toISOString().slice(0, 10),
      })),
      categoryBreakdown: aggregateCategoryStats(evaluations),
      difficultyBreakdown: difficultyRows.map((row) => ({
        difficulty: row.difficulty,
        completedCount: row._count.id || 0,
        averageScore: row._avg.overallScore
          ? Number(row._avg.overallScore.toFixed(1))
          : 0,
      })),
    };
  },

  async getSkills(userId) {
    const [evaluations, reports, latestResume] = await Promise.all([
      analyticsRepository.getEvaluationsWithQuestions(userId),
      analyticsRepository.getLatestReports(userId, 5),
      analyticsRepository.getLatestResume(userId),
    ]);

    return deriveSkillInsights(evaluations, reports, latestResume);
  },
};
