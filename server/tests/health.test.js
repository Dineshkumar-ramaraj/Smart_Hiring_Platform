import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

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

const mockCheckAi = vi.fn().mockResolvedValue({
  status: 'up',
  provider: 'openai',
  model: 'gpt-4o-mini',
  llmConfigured: true,
});

vi.mock('../src/integrations/ai/aiClient.js', () => ({
  aiHttpClient: {},
  checkAiServiceHealth: (...args) => mockCheckAi(...args),
}));

vi.mock('../src/integrations/judge0/judge0Client.js', () => ({
  isJudge0Configured: vi.fn().mockReturnValue(false),
  executeTestCaseWithJudge0: vi.fn(),
}));

import { createApp } from '../src/app.js';

describe('Express API Foundation (Phase 1)', () => {
  let app;

  beforeEach(() => {
    app = createApp();
    mockCheckAi.mockResolvedValue({
      status: 'up',
      provider: 'openai',
      model: 'gpt-4o-mini',
      llmConfigured: true,
    });
  });

  it('GET /api/health returns standardized success envelope with service statuses', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.service).toBe('ai-mock-practice-server');
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.databases.postgres.status).toBe('up');
    expect(res.body.data.databases.mongo.status).toBe('up');
    expect(res.body.data.aiService.status).toBe('up');
    expect(res.body.data.aiService.llmConfigured).toBe(true);
    expect(res.body.data.judge0Configured).toBe(false);
    expect(res.headers['x-request-id']).toBeTruthy();
  });

  it('GET /api/health reports degraded when LLM is not configured', async () => {
    mockCheckAi.mockResolvedValueOnce({
      status: 'up',
      provider: 'openai',
      model: 'gpt-4o-mini',
      llmConfigured: false,
    });

    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('degraded');
    expect(res.body.data.aiService.llmConfigured).toBe(false);
  });

  it('returns standardized 404 envelope for unknown API routes', async () => {
    const res = await request(app).get('/api/unknown-endpoint');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('Route not found');
    expect(Array.isArray(res.body.errors)).toBe(true);
  });
});
