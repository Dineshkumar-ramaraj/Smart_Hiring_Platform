import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { AUTH_COOKIE_NAME, signAuthToken } from '../src/utils/jwt.js';

const USER_ID = '88888888-8888-4888-8888-888888888888';
const TOKEN_ID = '99999999-9999-4999-8999-999999999999';

let mockAnalyticsState;

vi.mock('../src/config/postgres.js', () => ({
  checkPostgresHealth: vi.fn().mockResolvedValue({ status: 'up' }),
  connectPostgres: vi.fn(),
  disconnectPostgres: vi.fn(),
  prisma: {},
}));

vi.mock('../src/config/mongo.js', () => ({
  getMongoStatus: vi.fn().mockReturnValue({ status: 'up' }),
  connectMongo: vi.fn(),
  disconnectMongo: vi.fn(),
}));

vi.mock('../src/repositories/postgres/userRepository.js', () => ({
  userRepository: {
    findActiveSessionByTokenId: vi.fn(async (tokenId) =>
      tokenId === TOKEN_ID
        ? {
            id: 'sess-1',
            userId: USER_ID,
            tokenId: TOKEN_ID,
            revokedAt: null,
            expiresAt: new Date(Date.now() + 60_000),
          }
        : null
    ),
  },
}));

vi.mock('../src/repositories/postgres/analyticsRepository.js', () => ({
  analyticsRepository: {
    getInterviewCountsAndAverage: vi.fn(async () => mockAnalyticsState.interviewCounts),
    getCodingAccuracyStats: vi.fn(async () => mockAnalyticsState.codingStats),
    getLatestResume: vi.fn(async () => mockAnalyticsState.latestResume),
    getRecentInterviews: vi.fn(async () => mockAnalyticsState.recentInterviews),
    getCompletedInterviewsTrend: vi.fn(async () => mockAnalyticsState.trend),
    getEvaluationsWithQuestions: vi.fn(async () => mockAnalyticsState.evaluations),
    getLatestReports: vi.fn(async () => mockAnalyticsState.reports),
    getUserDifficultyStats: vi.fn(async () => mockAnalyticsState.difficultyStats),
  },
}));

import { createApp } from '../src/app.js';

describe('Analytics API (Phase 3)', () => {
  let app;
  let authCookie;

  beforeEach(() => {
    app = createApp();
    const token = signAuthToken({
      userId: USER_ID,
      email: 'analytics@example.com',
      role: 'USER',
      tokenId: TOKEN_ID,
    });
    authCookie = `${AUTH_COOKIE_NAME}=${token}`;

    mockAnalyticsState = {
      interviewCounts: { totalInterviews: 0, completedInterviews: 0, averageScore: 0 },
      codingStats: { totalSubmissions: 0, acceptedSubmissions: 0, codingAccuracy: 0 },
      latestResume: null,
      recentInterviews: [],
      trend: [],
      evaluations: [],
      reports: [],
      difficultyStats: [],
    };
  });

  it('requires authentication on /api/analytics/*', async () => {
    const res = await request(app).get('/api/analytics/overview');
    expect(res.status).toBe(401);
  });

  it('returns zeroed empty state for new users with no hardcoded metrics', async () => {
    const res = await request(app).get('/api/analytics/overview').set('Cookie', authCookie);

    expect(res.status).toBe(200);
    expect(res.body.data.summary.totalInterviews).toBe(0);
    expect(res.body.data.summary.completedInterviews).toBe(0);
    expect(res.body.data.summary.averageScore).toBe(0);
    expect(res.body.data.summary.codingAccuracy).toBe(0);
    expect(res.body.data.summary.resumeStatus).toBeNull();
    expect(res.body.data.recentInterviews).toEqual([]);
    expect(res.body.data.strongAreas).toEqual([]);
    expect(res.body.data.weakAreas).toEqual([]);
  });

  it('aggregates real interview, coding, resume, and evaluation metrics', async () => {
    mockAnalyticsState = {
      interviewCounts: { totalInterviews: 4, completedInterviews: 3, averageScore: 81.5 },
      codingStats: { totalSubmissions: 5, acceptedSubmissions: 4, codingAccuracy: 80 },
      latestResume: {
        id: 'res-1',
        originalFileName: 'resume.pdf',
        status: 'ANALYZED',
        analysis: { missing_skills: ['Kubernetes'] },
        updatedAt: new Date('2026-12-10T10:00:00Z'),
      },
      recentInterviews: [
        {
          id: 'int-1',
          title: 'Backend Node.js Mock',
          jobRole: 'Backend Developer',
          interviewType: 'Backend Developer',
          difficulty: 'INTERMEDIATE',
          status: 'COMPLETED',
          overallScore: 84,
          totalQuestions: 5,
          createdAt: new Date('2026-12-12T10:00:00Z'),
          completedAt: new Date('2026-12-12T10:30:00Z'),
        },
      ],
      trend: [
        {
          id: 'int-1',
          title: 'Backend Node.js Mock',
          jobRole: 'Backend Developer',
          difficulty: 'INTERMEDIATE',
          overallScore: 84,
          completedAt: new Date('2026-12-12T10:30:00Z'),
          createdAt: new Date('2026-12-12T10:00:00Z'),
        },
      ],
      evaluations: [
        {
          overallScore: 88,
          missingConcepts: [],
          answer: { question: { category: 'REST APIs', difficulty: 'INTERMEDIATE' } },
        },
        {
          overallScore: 58,
          missingConcepts: ['Database Indexing', 'Query Plans'],
          answer: { question: { category: 'SQL Optimization', difficulty: 'INTERMEDIATE' } },
        },
      ],
      reports: [
        {
          id: 'rep-1',
          recommendedTopics: ['PostgreSQL Indexing'],
          recommendations: [{ title: 'Review B-Tree vs Hash indexes' }],
        },
      ],
      difficultyStats: [
        { difficulty: 'INTERMEDIATE', _count: { id: 3 }, _avg: { overallScore: 81.5 } },
      ],
    };

    const [overviewRes, perfRes, skillsRes] = await Promise.all([
      request(app).get('/api/analytics/overview').set('Cookie', authCookie),
      request(app).get('/api/analytics/performance').set('Cookie', authCookie),
      request(app).get('/api/analytics/skills').set('Cookie', authCookie),
    ]);

    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.data.summary.averageScore).toBe(81.5);
    expect(overviewRes.body.data.summary.codingAccuracy).toBe(80);
    expect(overviewRes.body.data.summary.resumeStatus.status).toBe('ANALYZED');
    expect(overviewRes.body.data.strongAreas).toEqual([{ name: 'REST APIs', score: 88 }]);
    expect(overviewRes.body.data.weakAreas).toEqual([{ name: 'SQL Optimization', score: 58 }]);
    expect(overviewRes.body.data.learningRecommendations).toContain('PostgreSQL Indexing');
    expect(overviewRes.body.data.learningRecommendations).toContain('Practice Kubernetes');

    expect(perfRes.status).toBe(200);
    expect(perfRes.body.data.scoreTrend).toHaveLength(1);
    expect(perfRes.body.data.difficultyBreakdown[0].completedCount).toBe(3);

    expect(skillsRes.status).toBe(200);
    expect(skillsRes.body.data.missingConcepts[0].concept).toBe('Database Indexing');
  });
});
