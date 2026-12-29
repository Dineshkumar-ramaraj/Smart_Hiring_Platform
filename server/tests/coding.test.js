import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { AUTH_COOKIE_NAME, signAuthToken } from '../src/utils/jwt.js';

const USER_ID = '11112222-3333-4444-8555-666677778888';
const TOKEN_ID = '99998888-7777-4666-8555-444433332222';
const PROBLEM_ID = 'aaaa1111-bbbb-4ccc-8ddd-eeee22223333';
const SUBMISSION_ID = 'bbbb2222-cccc-4ddd-8eee-ffff33334444';

const fullProblem = {
  id: PROBLEM_ID,
  slug: 'two-sum',
  title: 'Two Sum',
  description: 'Find indices of two numbers adding up to target.',
  difficulty: 'BEGINNER',
  category: 'Arrays & Hashing',
  supportedLanguages: ['python', 'javascript'],
  sampleTestCases: [{ input: '4 9\n2 7 11 15', expectedOutput: '0 1' }],
  hiddenTestCases: [{ input: '2 6\n3 3', expectedOutput: '0 1' }],
  constraints: ['2 <= N <= 10^4'],
  starterCode: { python: 'print("0 1")', javascript: 'console.log("0 1")' },
};

let storedSubmission = null;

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
            id: 'sess-code',
            userId: USER_ID,
            tokenId: TOKEN_ID,
            revokedAt: null,
            expiresAt: new Date(Date.now() + 60_000),
          }
        : null
    ),
  },
}));

vi.mock('../src/integrations/judge0/judge0Client.js', () => ({
  executeTestCaseWithJudge0: vi.fn(async ({ stdin }) => ({
    status: 'ACCEPTED',
    statusDescription: 'Accepted',
    stdout: stdin.includes('2 7') ? '0 1' : '0 1',
    stderr: '',
    compileOutput: '',
    executionTime: 0.02,
    memoryUsed: 9400,
    passed: true,
  })),
}));

vi.mock('../src/integrations/ai/aiClient.js', () => ({
  checkAiServiceHealth: vi.fn().mockResolvedValue({ status: 'up' }),
  generateCodingProblemWithAi: vi.fn(async ({ topic, difficulty }) => ({
    problem: {
      title: `${topic} AI Challenge`,
      slug: 'sliding-window-ai-challenge',
      description: 'Find the maximum sum subarray of length K.',
      difficulty,
      category: topic,
      constraints: ['1 <= K <= N <= 10^5'],
      sample_test_cases: [{ input: '5 3\n2 1 5 1 3', expectedOutput: '9' }],
      hidden_test_cases: [{ input: '3 1\n-5 -2 -9', expectedOutput: '-2' }],
      starter_code: { python: 'print(9)', javascript: 'console.log(9)' },
    },
    metadata: { provider: 'openai', model: 'gpt-4o-mini', prompt_version: 'code-gen-problem-v1.0' },
  })),
  reviewCodeWithAi: vi.fn(async () => ({
    review: {
      code_quality_score: 92,
      correctness_analysis: 'Verified execution passed all 2/2 test cases.',
      time_complexity: 'O(n)',
      space_complexity: 'O(n)',
      bugs: [],
      optimization_suggestions: ['Handle empty stdin defensively.'],
      best_practices: ['Clear hash map variable naming.'],
      improved_approach: 'Single-pass hash map lookup.',
      follow_up_questions: ['What if the input array is sorted?'],
    },
    metadata: {
      provider: 'mock',
      model: 'mock-v1',
      prompt_version: 'code-review-v1.0',
    },
  })),
}));

vi.mock('../src/repositories/postgres/codingRepository.js', () => ({
  codingRepository: {
    listProblems: vi.fn(async () => {
      const { hiddenTestCases: _h, sampleTestCases: _s, ...summary } = fullProblem;
      return {
        items: [summary],
        pagination: { page: 1, limit: 12, total: 1, totalPages: 1 },
      };
    }),
    findPublicProblemById: vi.fn(async (id) => {
      if (id !== PROBLEM_ID) return null;
      const { hiddenTestCases: _hidden, ...publicProblem } = fullProblem;
      return publicProblem;
    }),
    findProblemWithAllTestsById: vi.fn(async (id) => (id === PROBLEM_ID ? fullProblem : null)),
    createProblem: vi.fn(async (data) => {
      const { hiddenTestCases: _h, ...publicCreated } = data;
      return { id: PROBLEM_ID, ...publicCreated, createdAt: new Date().toISOString() };
    }),
    createSubmissionWithResults: vi.fn(async (data) => {
      storedSubmission = {
        id: SUBMISSION_ID,
        ...data,
        evaluation: null,
        submittedAt: new Date().toISOString(),
        testResults: data.testResults.map((tr, i) => ({
          id: `tr-${i}`,
          ...tr,
          stdout: tr.isHidden ? null : tr.stdout,
          stderr: tr.isHidden ? null : tr.stderr,
        })),
      };
      return storedSubmission;
    }),
    saveSubmissionReview: vi.fn(async (_id, evaluation) => {
      storedSubmission.evaluation = evaluation;
      return storedSubmission;
    }),
    findSubmissionByIdForUser: vi.fn(async (id, userId) =>
      storedSubmission && storedSubmission.id === id && storedSubmission.userId === userId
        ? storedSubmission
        : null
    ),
  },
}));

import { createApp } from '../src/app.js';

describe('Coding Practice & Judge0 API (Phase 7)', () => {
  let app;
  let authCookie;

  beforeEach(() => {
    app = createApp();
    storedSubmission = null;
    const token = signAuthToken({
      userId: USER_ID,
      email: 'coder@example.com',
      role: 'USER',
      tokenId: TOKEN_ID,
    });
    authCookie = `${AUTH_COOKIE_NAME}=${token}`;
  });

  it('never exposes hiddenTestCases in problem endpoints', async () => {
    const listRes = await request(app).get('/api/code/problems').set('Cookie', authCookie);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items[0].hiddenTestCases).toBeUndefined();

    const detailRes = await request(app)
      .get(`/api/code/problems/${PROBLEM_ID}`)
      .set('Cookie', authCookie);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.problem.sampleTestCases).toHaveLength(1);
    expect(detailRes.body.data.problem.hiddenTestCases).toBeUndefined();
  });

  it('rejects unsupported languages on /api/code/run', async () => {
    const res = await request(app)
      .post('/api/code/run')
      .set('Cookie', authCookie)
      .send({
        problemId: PROBLEM_ID,
        language: 'ruby',
        sourceCode: 'puts "hi"',
      });
    expect(res.status).toBe(400);
  });

  it('runs sample tests and submits against hidden tests with AI code review without leaking hidden output', async () => {
    const runRes = await request(app)
      .post('/api/code/run')
      .set('Cookie', authCookie)
      .send({
        problemId: PROBLEM_ID,
        language: 'python',
        sourceCode: 'print("0 1")',
      });
    expect(runRes.status).toBe(200);
    expect(runRes.body.data.executionStatus).toBe('ACCEPTED');
    expect(runRes.body.data.totalCount).toBe(1);

    const submitRes = await request(app)
      .post('/api/code/submit')
      .set('Cookie', authCookie)
      .send({
        problemId: PROBLEM_ID,
        language: 'python',
        sourceCode: 'print("0 1")',
      });
    expect(submitRes.status).toBe(201);
    const sub = submitRes.body.data.submission;
    expect(sub.executionStatus).toBe('ACCEPTED');
    expect(sub.passedCount).toBe(2);
    expect(sub.totalCount).toBe(2);
    expect(sub.evaluation.code_quality_score).toBe(92);

    const hiddenResult = sub.testResults.find((tr) => tr.isHidden);
    expect(hiddenResult).toBeDefined();
    expect(hiddenResult.stdout).toBeNull();
    expect(hiddenResult.stderr).toBeNull();
  });

  it('generates a custom AI coding problem and hides hiddenTestCases from response', async () => {
    const res = await request(app)
      .post('/api/code/problems/generate')
      .set('Cookie', authCookie)
      .send({ topic: 'Sliding Window', difficulty: 'INTERMEDIATE' });

    expect(res.status).toBe(201);
    expect(res.body.data.problem.title).toBe('Sliding Window AI Challenge');
    expect(res.body.data.problem.hiddenTestCases).toBeUndefined();
  });

  it('retries AI code review for a submission whose review was unavailable', async () => {
    storedSubmission = {
      id: SUBMISSION_ID,
      userId: USER_ID,
      problemId: PROBLEM_ID,
      interviewId: null,
      language: 'python',
      sourceCode: 'print("0 1")',
      executionStatus: 'ACCEPTED',
      passedCount: 2,
      totalCount: 2,
      evaluation: null,
      submittedAt: new Date().toISOString(),
      problem: fullProblem,
      testResults: [],
    };

    const res = await request(app)
      .post(`/api/code/submissions/${SUBMISSION_ID}/review/retry`)
      .set('Cookie', authCookie);

    expect(res.status).toBe(200);
    expect(res.body.data.reviewUnavailable).toBe(false);
    expect(res.body.data.submission.evaluation.code_quality_score).toBe(92);
  });
});
