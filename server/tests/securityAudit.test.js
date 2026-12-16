import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { AUTH_COOKIE_NAME, signAuthToken } from '../src/utils/jwt.js';

const USER_A = '11111111-1111-4111-8111-111111111111';
const USER_B = '22222222-2222-4222-8222-222222222222';
const TOKEN_B = '33333333-3333-4333-8333-333333333333';
const RESUME_A = '44444444-4444-4444-8444-444444444444';
const INTERVIEW_A = '55555555-5555-4555-8555-555555555555';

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
      tokenId === TOKEN_B
        ? {
            id: 'sess-b',
            userId: USER_B,
            tokenId: TOKEN_B,
            revokedAt: null,
            expiresAt: new Date(Date.now() + 60_000),
          }
        : null
    ),
    updateUserAndProfile: vi.fn(async (_userId, payload) => ({ id: USER_B, ...payload })),
  },
}));

vi.mock('../src/repositories/postgres/resumeRepository.js', () => ({
  resumeRepository: {
    findByIdForUser: vi.fn(async (id, userId) =>
      id === RESUME_A && userId === USER_A ? { id: RESUME_A, userId: USER_A } : null
    ),
  },
}));

vi.mock('../src/repositories/postgres/interviewRepository.js', () => ({
  interviewRepository: {
    findByIdForUser: vi.fn(async (id, userId) =>
      id === INTERVIEW_A && userId === USER_A ? { id: INTERVIEW_A, userId: USER_A } : null
    ),
  },
}));

import { createApp } from '../src/app.js';

describe('Security & Ownership Audit (Phase 9)', () => {
  let app;
  let userBCookie;

  beforeEach(() => {
    app = createApp();
    const token = signAuthToken({
      userId: USER_B,
      email: 'userb@example.com',
      role: 'USER',
      tokenId: TOKEN_B,
    });
    userBCookie = `${AUTH_COOKIE_NAME}=${token}`;
  });

  it('strips NoSQL injection operator keys ($ne, $gt, dotted keys) from request payloads', async () => {
    const res = await request(app)
      .patch('/api/profile')
      .set('Cookie', userBCookie)
      .send({
        name: 'Safe Name',
        $ne: 'malicious',
        'nested.dotted': 'bad',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.user.$ne).toBeUndefined();
    expect(res.body.data.user['nested.dotted']).toBeUndefined();
  });

  it('blocks User B from accessing, analyzing, or deleting User A resources', async () => {
    const resumeRes = await request(app)
      .get(`/api/resumes/${RESUME_A}`)
      .set('Cookie', userBCookie);
    expect(resumeRes.status).toBe(404);

    const deleteRes = await request(app)
      .delete(`/api/resumes/${RESUME_A}`)
      .set('Cookie', userBCookie);
    expect(deleteRes.status).toBe(404);

    const interviewRes = await request(app)
      .get(`/api/interviews/${INTERVIEW_A}`)
      .set('Cookie', userBCookie);
    expect(interviewRes.status).toBe(404);

    const reportRes = await request(app)
      .get(`/api/interviews/${INTERVIEW_A}/report`)
      .set('Cookie', userBCookie);
    expect(reportRes.status).toBe(404);
  });
});
