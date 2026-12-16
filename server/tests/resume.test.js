import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { AUTH_COOKIE_NAME, signAuthToken } from '../src/utils/jwt.js';

const USER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const TOKEN_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const RESUME_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

let mockResumes;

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
            id: 'sess-res',
            userId: USER_ID,
            tokenId: TOKEN_ID,
            revokedAt: null,
            expiresAt: new Date(Date.now() + 60_000),
          }
        : null
    ),
  },
}));

vi.mock('../src/services/storageService.js', () => ({
  storageService: {
    save: vi.fn(async () => 'private-uuid-key.pdf'),
    read: vi.fn(async () => Buffer.from('%PDF-1.4\nSample Resume')),
    remove: vi.fn(async () => undefined),
  },
}));

vi.mock('../src/utils/pdfExtractor.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    isValidPdfBuffer: actual.isValidPdfBuffer,
    extractPdfText: vi.fn(async (buf) => {
      if (!actual.isValidPdfBuffer(buf)) {
        throw new Error('Invalid PDF');
      }
      return 'Ada Lovelace Senior Python FastAPI React PostgreSQL Engineer with 5 years experience.';
    }),
  };
});

vi.mock('../src/integrations/ai/aiClient.js', () => ({
  checkAiServiceHealth: vi.fn().mockResolvedValue({ status: 'up' }),
  parseResumeWithAi: vi.fn(async () => ({
    analysis: {
      technical_skills: ['Python', 'React', 'PostgreSQL'],
      programming_languages: ['Python', 'JavaScript'],
      frameworks: ['FastAPI', 'React'],
      tools: ['PostgreSQL'],
      projects: [],
      education: [],
      work_experience: [],
      strengths: ['Strong full-stack engineering'],
      missing_skills: ['Kubernetes'],
      summary: 'Experienced Python and React engineer.',
    },
    metadata: {
      provider: 'mock',
      model: 'mock-v1',
      prompt_version: 'resume-parse-v1.0',
    },
  })),
}));

vi.mock('../src/repositories/postgres/resumeRepository.js', () => ({
  resumeRepository: {
    create: vi.fn(async (data) => {
      const record = {
        id: RESUME_ID,
        ...data,
        analysis: null,
        status: 'UPLOADED',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      mockResumes.set(RESUME_ID, record);
      return record;
    }),
    listByUser: vi.fn(async () => ({
      items: Array.from(mockResumes.values()).map(({ storageKey: _k, ...rest }) => rest),
      pagination: { page: 1, limit: 10, total: mockResumes.size, totalPages: 1 },
    })),
    findByIdForUser: vi.fn(async (id, userId) => {
      const rec = mockResumes.get(id);
      return rec && rec.userId === userId ? rec : null;
    }),
    updateStatusAndAnalysis: vi.fn(async (id, { status, analysis }) => {
      const rec = mockResumes.get(id);
      rec.status = status;
      if (analysis !== undefined) rec.analysis = analysis;
      return rec;
    }),
    replaceFile: vi.fn(async (id, data) => {
      const rec = mockResumes.get(id);
      Object.assign(rec, data, { analysis: null, status: 'UPLOADED' });
      return rec;
    }),
    deleteById: vi.fn(async (id) => {
      mockResumes.delete(id);
    }),
  },
}));

import { createApp } from '../src/app.js';

describe('Resume Management API (Phase 4)', () => {
  let app;
  let authCookie;

  beforeEach(() => {
    app = createApp();
    mockResumes = new Map();
    const token = signAuthToken({
      userId: USER_ID,
      email: 'resume@example.com',
      role: 'USER',
      tokenId: TOKEN_ID,
    });
    authCookie = `${AUTH_COOKIE_NAME}=${token}`;
  });

  it('rejects non-PDF files and invalid PDF magic bytes', async () => {
    const fakePdf = Buffer.from('NOT_A_PDF_FILE');
    const res = await request(app)
      .post('/api/resumes')
      .set('Cookie', authCookie)
      .attach('file', fakePdf, { filename: 'resume.pdf', contentType: 'application/pdf' });

    expect(res.status).toBe(400);
    expect(res.body.message).toContain('Invalid PDF');
  });

  it('uploads PDF, hides storageKey, analyzes even when MongoDB is degraded, replaces, and deletes', async () => {
    const validPdf = Buffer.from('%PDF-1.4\nFake valid PDF bytes for test');

    const uploadRes = await request(app)
      .post('/api/resumes')
      .set('Cookie', authCookie)
      .attach('file', validPdf, { filename: 'ada_cv.pdf', contentType: 'application/pdf' });

    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.data.resume.originalFileName).toBe('ada_cv.pdf');
    expect(uploadRes.body.data.resume.storageKey).toBeUndefined();

    const analyzeRes = await request(app)
      .post(`/api/resumes/${RESUME_ID}/analyze`)
      .set('Cookie', authCookie)
      .send({ targetRole: 'Full Stack Engineer' });

    expect(analyzeRes.status).toBe(200);
    expect(analyzeRes.body.data.resume.status).toBe('ANALYZED');
    expect(analyzeRes.body.data.resume.analysis.programming_languages).toContain('Python');

    const fileRes = await request(app)
      .get(`/api/resumes/${RESUME_ID}/file`)
      .set('Cookie', authCookie);
    expect(fileRes.status).toBe(200);
    expect(fileRes.headers['content-type']).toContain('application/pdf');

    const replaceRes = await request(app)
      .put(`/api/resumes/${RESUME_ID}`)
      .set('Cookie', authCookie)
      .attach('file', validPdf, { filename: 'ada_cv_v2.pdf', contentType: 'application/pdf' });
    expect(replaceRes.status).toBe(200);
    expect(replaceRes.body.data.resume.originalFileName).toBe('ada_cv_v2.pdf');

    const deleteRes = await request(app)
      .delete(`/api/resumes/${RESUME_ID}`)
      .set('Cookie', authCookie);
    expect(deleteRes.status).toBe(200);
  });
});
