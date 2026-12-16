import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';

const mockUsers = new Map();
const mockSessions = new Map();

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
    findByEmail: vi.fn(async (email) => mockUsers.get(email.toLowerCase()) || null),
    findByIdWithProfile: vi.fn(async (id) => {
      for (const user of mockUsers.values()) {
        if (user.id === id) {
          const { passwordHash: _ignored, ...safeUser } = user;
          return safeUser;
        }
      }
      return null;
    }),
    createUserWithDefaults: vi.fn(async ({ name, email, passwordHash }) => {
      const user = {
        id: '11111111-1111-4111-8111-111111111111',
        name,
        email: email.toLowerCase(),
        passwordHash,
        role: 'USER',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        profile: {
          experienceLevel: 'INTERMEDIATE',
          preferredRoles: [],
          technicalSkills: [],
        },
        subscription: {
          plan: 'FREE',
          status: 'ACTIVE',
          aiCreditsRemaining: 50,
        },
      };
      mockUsers.set(user.email, user);
      const { passwordHash: _ignored, ...safeUser } = user;
      return safeUser;
    }),
    createSession: vi.fn(async ({ userId, tokenId, userAgent, ipAddress, expiresAt }) => {
      const session = {
        id: `sess-${tokenId}`,
        userId,
        tokenId,
        userAgent,
        ipAddress,
        expiresAt,
        revokedAt: null,
        createdAt: new Date(),
      };
      mockSessions.set(tokenId, session);
      return session;
    }),
    findActiveSessionByTokenId: vi.fn(async (tokenId) => {
      const session = mockSessions.get(tokenId);
      if (!session || session.revokedAt || session.expiresAt <= new Date()) {
        return null;
      }
      return session;
    }),
    revokeSessionByTokenId: vi.fn(async (tokenId) => {
      const session = mockSessions.get(tokenId);
      if (session) {
        session.revokedAt = new Date();
      }
      return { count: session ? 1 : 0 };
    }),
  },
}));

import { createApp } from '../src/app.js';

describe('Authentication API (Phase 2)', () => {
  let app;

  beforeEach(() => {
    mockUsers.clear();
    mockSessions.clear();
    app = createApp();
  });

  it('registers a user, sets httpOnly cookie, and hides passwordHash', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe('ada@example.com');
    expect(res.body.data.user.passwordHash).toBeUndefined();

    const setCookie = res.headers['set-cookie']?.[0];
    expect(setCookie).toBeDefined();
    expect(setCookie).toContain('amp_access_token=');
    expect(setCookie.toLowerCase()).toContain('httponly');
  });

  it('rejects registration with mismatched passwords or weak password', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Ada',
      email: 'ada@example.com',
      password: 'weak',
      confirmPassword: 'different',
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.errors.length).toBeGreaterThan(0);
  });

  it('logs in, accesses /api/auth/me, logs out, and invalidates the session', async () => {
    const hash = await bcrypt.hash('Password123', 10);
    mockUsers.set('dev@example.com', {
      id: '22222222-2222-4222-8222-222222222222',
      name: 'Dev User',
      email: 'dev@example.com',
      passwordHash: hash,
      role: 'USER',
      profile: { experienceLevel: 'INTERMEDIATE', preferredRoles: [], technicalSkills: [] },
      subscription: { plan: 'FREE', status: 'ACTIVE', aiCreditsRemaining: 50 },
    });

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'dev@example.com',
      password: 'Password123',
    });
    expect(loginRes.status).toBe(200);
    const cookie = loginRes.headers['set-cookie'];

    const meRes = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('dev@example.com');

    const logoutRes = await request(app).post('/api/auth/logout').set('Cookie', cookie);
    expect(logoutRes.status).toBe(200);

    // Reusing revoked token cookie must fail
    const meAfterLogout = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(meAfterLogout.status).toBe(401);
  });

  it('rejects unauthenticated requests to /api/auth/me', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('blocks state-changing requests with invalid Origin or Referer (CORS & CSRF protection)', async () => {
    const originRes = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'https://evil.example.com')
      .send({ email: 'dev@example.com', password: 'Password123' });

    expect(originRes.status).toBe(403);

    const refererRes = await request(app)
      .post('/api/auth/login')
      .set('Referer', 'https://evil.example.com/attack.html')
      .send({ email: 'dev@example.com', password: 'Password123' });

    expect(refererRes.status).toBe(403);
    expect(refererRes.body.message).toContain('CSRF');
  });
});
