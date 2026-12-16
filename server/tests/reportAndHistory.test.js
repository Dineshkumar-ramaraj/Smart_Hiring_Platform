import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { AUTH_COOKIE_NAME, signAuthToken } from '../src/utils/jwt.js';

const USER_ID = '55556666-7777-4888-8999-000011112222';
const TOKEN_ID = '11110000-2222-4333-8444-555566667777';
const INTERVIEW_ID = '77776666-5555-4444-8333-222211110000';

let persistedReport = null;
let mockInterview = null;
const generateReportSpy = vi.fn();

vi.mock('../src/config/postgres.js', () => ({
  checkPostgresHealth: vi.fn().mockResolvedValue({ status: 'up' }),
  connectPostgres: vi.fn(),
  disconnectPostgres: vi.fn(),
  prisma: {},
}));

vi.mock('../src/config/mongo.js', () => ({
  getMongoStatus: vi.fn().mockReturnValue({ status: 'degraded' }),
  connectMongo: vi.fn(),
  disconnectMongo: vi.fn(),
}));

vi.mock('../src/repositories/postgres/userRepository.js', () => ({
  userRepository: {
    findActiveSessionByTokenId: vi.fn(async (tokenId) =>
      tokenId === TOKEN_ID
        ? {
            id: 'sess-rep',
            userId: USER_ID,
            tokenId: TOKEN_ID,
            revokedAt: null,
            expiresAt: new Date(Date.now() + 60_000),
          }
        : null
    ),
  },
}));

vi.mock('../src/integrations/ai/aiClient.js', () => ({
  checkAiServiceHealth: vi.fn().mockResolvedValue({ status: 'up' }),
  generateReportWithAi: (...args) => generateReportSpy(...args),
}));

vi.mock('../src/repositories/postgres/reportRepository.js', () => ({
  reportRepository: {
    findByInterviewIdForUser: vi.fn(async () => persistedReport),
    upsertReport: vi.fn(async (data) => {
      persistedReport = {
        id: 'rep-1',
        ...data,
        generatedAt: new Date().toISOString(),
      };
      return persistedReport;
    }),
  },
}));

vi.mock('../src/repositories/postgres/interviewRepository.js', () => ({
  interviewRepository: {
    findByIdForUser: vi.fn(async (id, userId) =>
      mockInterview && mockInterview.id === id && mockInterview.userId === userId
        ? mockInterview
        : null
    ),
    listByUser: vi.fn(async (_userId, query) => ({
      items: [
        {
          id: INTERVIEW_ID,
          title: 'Backend Screening',
          jobRole: query.role || 'Backend Developer',
          interviewType: 'Backend Developer',
          difficulty: query.difficulty || 'INTERMEDIATE',
          status: 'COMPLETED',
          overallScore: 85,
          createdAt: new Date().toISOString(),
        },
      ],
      pagination: { page: query.page || 1, limit: query.limit || 10, total: 1, totalPages: 1 },
    })),
  },
}));

import { createApp } from '../src/app.js';

describe('Performance Reports & Interview History API (Phase 8)', () => {
  let app;
  let authCookie;

  beforeEach(() => {
    app = createApp();
    persistedReport = null;
    generateReportSpy.mockReset();
    generateReportSpy.mockResolvedValue({
      report: {
        overall_score: 85,
        category_scores: { technical: 86, communication: 88, problem_solving: 82, coding: 80 },
        strengths: ['Clear PostgreSQL explanation'],
        weaknesses: ['Add more concurrency details'],
        missing_concepts: ['MVCC'],
        recommendations: [{ title: 'Study MVCC', description: 'Read isolation docs', priority: 'HIGH' }],
        recommended_topics: ['PostgreSQL MVCC'],
        learning_roadmap: [
          {
            phase: 'Week 1',
            timeframe: '5 days',
            focus_areas: ['Databases'],
            action_items: ['Practice transaction isolation scenarios'],
          },
        ],
        summary: 'Strong backend performance with targeted database improvements.',
      },
      metadata: { provider: 'mock', model: 'mock-v1', prompt_version: 'report-gen-v1.0' },
    });

    mockInterview = {
      id: INTERVIEW_ID,
      userId: USER_ID,
      title: 'Backend Screening',
      jobRole: 'Backend Developer',
      interviewType: 'Backend Developer',
      difficulty: 'INTERMEDIATE',
      totalQuestions: 1,
      status: 'COMPLETED',
      overallScore: 85,
      questions: [
        {
          id: 'q1',
          order: 1,
          question: 'Explain indexing.',
          category: 'Databases',
          difficulty: 'INTERMEDIATE',
          answer: {
            answerText: 'B-Tree speeds up lookups.',
            answerMode: 'TEXT',
            evaluation: { overallScore: 85, dimensionScores: { technical_accuracy: 85 } },
          },
        },
      ],
      codingSubmissions: [],
    };

    const token = signAuthToken({
      userId: USER_ID,
      email: 'report@example.com',
      role: 'USER',
      tokenId: TOKEN_ID,
    });
    authCookie = `${AUTH_COOKIE_NAME}=${token}`;
  });

  it('generates and persists report once, avoiding LLM regeneration on subsequent fetches', async () => {
    const firstRes = await request(app)
      .get(`/api/interviews/${INTERVIEW_ID}/report`)
      .set('Cookie', authCookie);
    expect(firstRes.status).toBe(200);
    expect(firstRes.body.data.report.overallScore).toBe(85);
    expect(generateReportSpy).toHaveBeenCalledTimes(1);

    const secondRes = await request(app)
      .get(`/api/interviews/${INTERVIEW_ID}/report`)
      .set('Cookie', authCookie);
    expect(secondRes.status).toBe(200);
    expect(secondRes.body.data.report.summary).toContain('Strong backend performance');
    expect(generateReportSpy).toHaveBeenCalledTimes(1);
  });

  it('rejects report generation for uncompleted interviews', async () => {
    mockInterview.status = 'IN_PROGRESS';
    const res = await request(app)
      .get(`/api/interviews/${INTERVIEW_ID}/report`)
      .set('Cookie', authCookie);
    expect(res.status).toBe(400);
  });

  it('supports paginated and filtered interview history queries', async () => {
    const res = await request(app)
      .get('/api/interviews?page=1&limit=8&role=Backend&difficulty=INTERMEDIATE&search=Screening')
      .set('Cookie', authCookie);
    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.pagination.total).toBe(1);
  });
});
