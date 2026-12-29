import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { AUTH_COOKIE_NAME, signAuthToken } from '../src/utils/jwt.js';

const USER_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const TOKEN_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const INTERVIEW_ID = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
const QUESTION_ID = '12121212-1212-4121-8121-121212121212';
const ANSWER_ID = '34343434-3434-4343-8343-343434343434';

let interviewStore;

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
            id: 'sess-int',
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
  parseResumeWithAi: vi.fn(),
  streamInterviewQuestionWithAi: vi.fn(async (_payload, { onToken }) => {
    onToken?.('Explain ');
    onToken?.('database indexing.');
    return {
      question_data: {
        question: 'Explain database indexing.',
        category: 'PostgreSQL',
        difficulty: 'INTERMEDIATE',
        expected_concepts: ['B-Tree', 'Query Plans'],
        question_type: 'TECHNICAL',
        is_follow_up: false,
      },
      metadata: {
        provider: 'mock',
        model: 'mock-v1',
        prompt_version: 'interview-question-v1.0',
      },
    };
  }),
  evaluateAnswerWithAi: vi.fn(async () => ({
    evaluation: {
      overall_score: 86,
      dimension_scores: { technical_accuracy: 88, clarity: 84 },
      strengths: ['Clearly explained B-Tree lookups'],
      weaknesses: ['Could mention write amplification'],
      missing_concepts: ['Composite index column order'],
      incorrect_statements: [],
      suggestions: ['Add an EXPLAIN ANALYZE example'],
      improved_answer: 'B-Tree indexes speed up equality and range queries.',
      follow_up_suggestions: ['When would a GIN index be preferred?'],
    },
    metadata: {
      provider: 'openai',
      model: 'gpt-4o-mini',
      prompt_version: 'answer-eval-v1.0',
    },
  })),
  generateReportWithAi: vi.fn(async () => ({
    report: {
      overall_score: 86,
      category_scores: { technical: 88, communication: 84, problem_solving: 85, coding: 0 },
      strengths: ['Clear indexing explanation'],
      weaknesses: [],
      missing_concepts: [],
      recommendations: [],
      recommended_topics: ['Composite Indexes'],
      learning_roadmap: [],
      summary: 'Strong technical response.',
    },
    metadata: {
      provider: 'openai',
      model: 'gpt-4o-mini',
      prompt_version: 'report-gen-v1.0',
    },
  })),
}));

vi.mock('../src/repositories/postgres/interviewRepository.js', () => ({
  interviewRepository: {
    create: vi.fn(async (data) => {
      interviewStore = {
        id: INTERVIEW_ID,
        ...data,
        currentQuestionOrder: 0,
        overallScore: null,
        startedAt: null,
        completedAt: null,
        questions: [],
        resume: null,
        report: null,
      };
      return interviewStore;
    }),
    listByUser: vi.fn(async () => ({
      items: interviewStore ? [interviewStore] : [],
      pagination: { page: 1, limit: 10, total: interviewStore ? 1 : 0, totalPages: 1 },
    })),
    findByIdForUser: vi.fn(async (id, userId) =>
      interviewStore && interviewStore.id === id && interviewStore.userId === userId
        ? interviewStore
        : null
    ),
    markStarted: vi.fn(async () => {
      interviewStore.status = 'IN_PROGRESS';
      interviewStore.startedAt = new Date();
      return interviewStore;
    }),
    markInterrupted: vi.fn(async () => {
      interviewStore.status = 'INTERRUPTED';
      return interviewStore;
    }),
    createQuestionAndAdvanceOrder: vi.fn(async (_id, payload) => {
      const q = {
        id: QUESTION_ID,
        interviewId: INTERVIEW_ID,
        ...payload,
        status: 'ASKED',
        answer: null,
      };
      interviewStore.questions.push(q);
      interviewStore.currentQuestionOrder = payload.order;
      return q;
    }),
    findQuestionForInterview: vi.fn(async (questionId, interviewId) => {
      if (!interviewStore || interviewStore.id !== interviewId) return null;
      return interviewStore.questions.find((q) => q.id === questionId) || null;
    }),
    saveAnswer: vi.fn(async ({ questionId, answerText, answerMode }) => {
      const q = interviewStore.questions.find((item) => item.id === questionId);
      if (q.answer) {
        return { answer: q.answer, alreadyExisted: true };
      }
      const answer = {
        id: ANSWER_ID,
        questionId,
        answerText,
        answerMode,
        evaluation: null,
      };
      q.answer = answer;
      q.status = 'ANSWERED';
      return { answer, alreadyExisted: false };
    }),
    saveEvaluation: vi.fn(async (answerId, evalData) => {
      const evaluation = {
        id: 'eval-1',
        answerId,
        overallScore: evalData.overall_score,
        dimensionScores: evalData.dimension_scores,
        strengths: evalData.strengths,
        weaknesses: evalData.weaknesses,
        missingConcepts: evalData.missing_concepts,
        incorrectStatements: evalData.incorrect_statements,
        suggestions: evalData.suggestions,
        improvedAnswer: evalData.improved_answer,
        followUpSuggestions: evalData.follow_up_suggestions,
      };
      for (const q of interviewStore.questions) {
        if (q.answer?.id === answerId) {
          q.answer.evaluation = evaluation;
        }
      }
      return evaluation;
    }),
    finishInterview: vi.fn(async (_id, _userId, overallScore) => {
      interviewStore.status = 'COMPLETED';
      interviewStore.completedAt = new Date();
      interviewStore.overallScore = overallScore;
      return interviewStore;
    }),
  },
}));

vi.mock('../src/repositories/postgres/reportRepository.js', () => ({
  reportRepository: {
    findByInterviewIdForUser: vi.fn().mockResolvedValue(null),
    upsertReport: vi.fn(async (data) => ({ id: 'rep-1', ...data })),
  },
}));

import { createApp } from '../src/app.js';

describe('AI Mock Interview API (Phase 5)', () => {
  let app;
  let authCookie;

  beforeEach(() => {
    app = createApp();
    interviewStore = null;
    const token = signAuthToken({
      userId: USER_ID,
      email: 'candidate@example.com',
      role: 'USER',
      tokenId: TOKEN_ID,
    });
    authCookie = `${AUTH_COOKIE_NAME}=${token}`;
  });

  it('creates interview, streams question via SSE, prevents duplicate answers, and finishes', async () => {
    const createRes = await request(app)
      .post('/api/interviews')
      .set('Cookie', authCookie)
      .send({
        title: 'Backend Screening',
        jobRole: 'Backend Developer',
        interviewType: 'Backend Developer',
        difficulty: 'INTERMEDIATE',
        totalQuestions: 3,
        technologies: ['Node.js', 'PostgreSQL'],
      });
    expect(createRes.status).toBe(201);

    const startRes = await request(app)
      .post(`/api/interviews/${INTERVIEW_ID}/start`)
      .set('Cookie', authCookie);
    expect(startRes.status).toBe(200);
    expect(startRes.body.data.interview.status).toBe('IN_PROGRESS');

    const streamRes = await request(app)
      .get(`/api/interviews/${INTERVIEW_ID}/questions/stream`)
      .set('Cookie', authCookie);
    expect(streamRes.status).toBe(200);
    expect(streamRes.headers['content-type']).toContain('text/event-stream');
    expect(streamRes.text).toContain('event: token');
    expect(streamRes.text).toContain('event: complete');
    expect(streamRes.text).toContain('Explain database indexing.');

    // Re-streaming unanswered question resumes cleanly without creating a second question
    const resumeStreamRes = await request(app)
      .get(`/api/interviews/${INTERVIEW_ID}/questions/stream`)
      .set('Cookie', authCookie);
    expect(resumeStreamRes.text).toContain('"resumed":true');
    expect(interviewStore.questions).toHaveLength(1);

    const answerRes = await request(app)
      .post(`/api/interviews/${INTERVIEW_ID}/answers`)
      .set('Cookie', authCookie)
      .send({
        questionId: QUESTION_ID,
        answerText: 'B-Tree indexes store sorted keys to accelerate range and equality lookups.',
        answerMode: 'TEXT',
      });
    expect(answerRes.status).toBe(201);
    expect(answerRes.body.data.evaluation.overallScore).toBe(86);

    // Duplicate answer submission returns idempotent 200
    const dupRes = await request(app)
      .post(`/api/interviews/${INTERVIEW_ID}/answers`)
      .set('Cookie', authCookie)
      .send({
        questionId: QUESTION_ID,
        answerText: 'Duplicate attempt',
        answerMode: 'TEXT',
      });
    expect(dupRes.status).toBe(200);
    expect(dupRes.body.data.idempotent).toBe(true);

    const finishRes = await request(app)
      .post(`/api/interviews/${INTERVIEW_ID}/finish`)
      .set('Cookie', authCookie);
    expect(finishRes.status).toBe(200);
    expect(finishRes.body.data.interview.status).toBe('COMPLETED');
    expect(finishRes.body.data.interview.overallScore).toBe(86);
  });

  it('recovers when an existing answer has evaluation: null instead of trapping idempotent response', async () => {
    interviewStore = {
      id: INTERVIEW_ID,
      userId: USER_ID,
      jobRole: 'Backend Developer',
      interviewType: 'Backend Developer',
      difficulty: 'INTERMEDIATE',
      totalQuestions: 3,
      status: 'IN_PROGRESS',
      questions: [
        {
          id: QUESTION_ID,
          order: 1,
          question: 'Explain indexing.',
          difficulty: 'INTERMEDIATE',
          expectedConcepts: ['B-Tree'],
          answer: {
            id: ANSWER_ID,
            questionId: QUESTION_ID,
            answerText: 'Saved answer text before AI outage.',
            answerMode: 'TEXT',
            evaluation: null,
          },
        },
      ],
      resume: null,
      report: null,
    };

    const res = await request(app)
      .post(`/api/interviews/${INTERVIEW_ID}/answers`)
      .set('Cookie', authCookie)
      .send({
        questionId: QUESTION_ID,
        answerText: 'Saved answer text before AI outage.',
        answerMode: 'TEXT',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.idempotent).toBe(false);
    expect(res.body.data.evaluation).not.toBeNull();
    expect(res.body.data.evaluation.overallScore).toBe(86);
  });

  it('POST /api/interviews/:id/report/retry regenerates missing report for completed interview', async () => {
    interviewStore = {
      id: INTERVIEW_ID,
      userId: USER_ID,
      title: 'Retry Report Test',
      jobRole: 'Backend Developer',
      interviewType: 'Technical',
      difficulty: 'INTERMEDIATE',
      totalQuestions: 1,
      status: 'COMPLETED',
      overallScore: 86,
      questions: [],
      codingSubmissions: [],
      resume: null,
      report: null,
    };

    const res = await request(app)
      .post(`/api/interviews/${INTERVIEW_ID}/report/retry`)
      .set('Cookie', authCookie);

    expect(res.status).toBe(200);
    expect(res.body.data.report.summary).toBe('Strong technical response.');
  });
});
