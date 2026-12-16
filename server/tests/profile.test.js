import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import { AUTH_COOKIE_NAME, signAuthToken } from '../src/utils/jwt.js';

const USER_ID = '33333333-3333-4333-8333-333333333333';
const TOKEN_ID = '44444444-4444-4444-8444-444444444444';
const OTHER_SESSION_ID = '55555555-5555-4555-8555-555555555555';

let currentUser;
let sessions;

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
    findActiveSessionByTokenId: vi.fn(async (tokenId) => {
      return sessions.find((s) => s.tokenId === tokenId && !s.revokedAt) || null;
    }),
    findByIdWithProfile: vi.fn(async () => currentUser),
    listActiveSessions: vi.fn(async () => sessions.filter((s) => !s.revokedAt)),
    updateUserAndProfile: vi.fn(async (_userId, payload) => {
      if (payload.name) currentUser.name = payload.name;
      if (payload.experienceLevel) currentUser.profile.experienceLevel = payload.experienceLevel;
      if (payload.preferredRoles) currentUser.profile.preferredRoles = payload.preferredRoles;
      if (payload.technicalSkills) currentUser.profile.technicalSkills = payload.technicalSkills;
      return currentUser;
    }),
    findUserPasswordById: vi.fn(async () => ({
      id: USER_ID,
      passwordHash: await bcrypt.hash('OldPass123', 10),
    })),
    updatePasswordHash: vi.fn(async () => undefined),
    revokeSessionForUser: vi.fn(async (sessionId) => {
      const target = sessions.find((s) => s.id === sessionId);
      if (target) {
        target.revokedAt = new Date();
        return { count: 1 };
      }
      return { count: 0 };
    }),
    deleteUserById: vi.fn(async () => undefined),
  },
}));

import { createApp } from '../src/app.js';

describe('Profile & Session API (Phase 2)', () => {
  let app;
  let authCookie;

  beforeEach(() => {
    app = createApp();
    currentUser = {
      id: USER_ID,
      name: 'Grace Hopper',
      email: 'grace@example.com',
      role: 'USER',
      profile: {
        experienceLevel: 'INTERMEDIATE',
        preferredRoles: ['Backend Engineer'],
        technicalSkills: ['Node.js'],
      },
    };
    sessions = [
      {
        id: '66666666-6666-4666-8666-666666666666',
        userId: USER_ID,
        tokenId: TOKEN_ID,
        userAgent: 'Vitest',
        ipAddress: '127.0.0.1',
        expiresAt: new Date(Date.now() + 60_000),
        revokedAt: null,
        createdAt: new Date(),
      },
      {
        id: OTHER_SESSION_ID,
        userId: USER_ID,
        tokenId: '77777777-7777-4777-8777-777777777777',
        userAgent: 'Old Browser',
        ipAddress: '127.0.0.1',
        expiresAt: new Date(Date.now() + 60_000),
        revokedAt: null,
        createdAt: new Date(),
      },
    ];
    const token = signAuthToken({
      userId: USER_ID,
      email: currentUser.email,
      role: 'USER',
      tokenId: TOKEN_ID,
    });
    authCookie = `${AUTH_COOKIE_NAME}=${token}`;
  });

  it('GET /api/profile returns user profile and active sessions', async () => {
    const res = await request(app).get('/api/profile').set('Cookie', authCookie);
    expect(res.status).toBe(200);
    expect(res.body.data.user.name).toBe('Grace Hopper');
    expect(res.body.data.sessions).toHaveLength(2);
    expect(res.body.data.sessions[0].isCurrent).toBe(true);
  });

  it('PATCH /api/profile updates name and technical skills', async () => {
    const res = await request(app)
      .patch('/api/profile')
      .set('Cookie', authCookie)
      .send({
        name: 'Rear Admiral Grace Hopper',
        experienceLevel: 'ADVANCED',
        technicalSkills: ['Node.js', 'PostgreSQL', 'Python'],
      });

    expect(res.status).toBe(200);
    expect(res.body.data.user.name).toBe('Rear Admiral Grace Hopper');
    expect(res.body.data.user.profile.experienceLevel).toBe('ADVANCED');
  });

  it('PATCH /api/profile/password validates current password', async () => {
    const badRes = await request(app)
      .patch('/api/profile/password')
      .set('Cookie', authCookie)
      .send({
        currentPassword: 'WrongPassword1',
        newPassword: 'NewPassword123',
        confirmNewPassword: 'NewPassword123',
      });
    expect(badRes.status).toBe(400);

    const okRes = await request(app)
      .patch('/api/profile/password')
      .set('Cookie', authCookie)
      .send({
        currentPassword: 'OldPass123',
        newPassword: 'NewPassword123',
        confirmNewPassword: 'NewPassword123',
      });
    expect(okRes.status).toBe(200);
  });

  it('DELETE /api/profile/sessions/:sessionId revokes a session', async () => {
    const res = await request(app)
      .delete(`/api/profile/sessions/${OTHER_SESSION_ID}`)
      .set('Cookie', authCookie);
    expect(res.status).toBe(200);
  });
});
