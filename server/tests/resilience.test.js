import { Readable } from 'node:stream';
import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import { ZodError } from 'zod';
import { errorHandler } from '../src/middleware/errorMiddleware.js';
import { requestIdMiddleware } from '../src/middleware/requestIdMiddleware.js';
import { AppError } from '../src/utils/AppError.js';
import {
  aiHttpClient,
  mapAiError,
  streamInterviewQuestionWithAi,
} from '../src/integrations/ai/aiClient.js';

describe('AI Error Mapping & Stream Parsing Resilience', () => {
  it('maps timeout, network, auth, rate-limit, 503, 504, and ZodError accurately', async () => {
    const timeoutErr = await mapAiError({ code: 'ECONNABORTED', message: 'timeout' }, 'ctx');
    expect(timeoutErr.statusCode).toBe(504);
    expect(timeoutErr.code).toBe('AI_TIMEOUT');
    expect(timeoutErr.retryable).toBe(true);

    const connErr = await mapAiError({ code: 'ECONNREFUSED', message: 'refused' }, 'ctx');
    expect(connErr.statusCode).toBe(503);
    expect(connErr.code).toBe('AI_UNREACHABLE');
    expect(connErr.retryable).toBe(true);

    const authErr = await mapAiError(
      { response: { status: 401, data: { detail: 'bad secret' } } },
      'ctx'
    );
    expect(authErr.statusCode).toBe(502);
    expect(authErr.code).toBe('AI_AUTH_MISCONFIGURED');
    expect(authErr.retryable).toBe(false);

    const rateErr = await mapAiError(
      { response: { status: 429, data: { error: { code: 'LLM_RATE_LIMIT', message: 'slow down', retryable: true } } } },
      'ctx'
    );
    expect(rateErr.statusCode).toBe(429);
    expect(rateErr.code).toBe('AI_RATE_LIMITED');
    expect(rateErr.retryable).toBe(true);

    const configStream = Readable.from([
      Buffer.from(
        JSON.stringify({
          error: { code: 'LLM_CONFIG_ERROR', message: 'Key missing', retryable: false },
        })
      ),
    ]);
    const configErr = await mapAiError(
      { response: { status: 503, data: configStream } },
      'ctx'
    );
    expect(configErr.statusCode).toBe(503);
    expect(configErr.code).toBe('AI_NOT_CONFIGURED');
    expect(configErr.retryable).toBe(false);

    const zodErr = await mapAiError(new ZodError([]), 'ctx');
    expect(zodErr.statusCode).toBe(502);
    expect(zodErr.code).toBe('AI_BAD_RESPONSE');
  });

  it('streamInterviewQuestionWithAi handles CRLF, split UTF-8, multi-line data, and trailing frame', async () => {
    const completePayload = {
      question_data: {
        question: 'How does UTF-8 — encoding work?',
        category: 'Fundamentals',
        difficulty: 'INTERMEDIATE',
        expected_concepts: ['Code points'],
        question_type: 'TECHNICAL',
        is_follow_up: false,
      },
      metadata: {
        provider: 'openai',
        model: 'gpt-4o-mini',
        prompt_version: 'v1',
      },
    };
    const emDash = Buffer.from('—', 'utf8');
    const chunks = [
      Buffer.concat([Buffer.from('event: token\r\ndata: {"token":"Hi '), emDash.subarray(0, 1)]),
      Buffer.concat([emDash.subarray(1), Buffer.from('"}\r\n\r\n')]),
      Buffer.from(`event: complete\r\ndata: ${JSON.stringify(completePayload).slice(0, 20)}\r\ndata: ${JSON.stringify(completePayload).slice(20)}`),
    ];
    // Fix split JSON across two data lines: join with \n (valid inside JSON whitespace)
    const completeStr = JSON.stringify(completePayload);
    const splitAt = completeStr.indexOf(',"category"');
    chunks[2] = Buffer.from(
      `event: complete\r\ndata: ${completeStr.slice(0, splitAt)}\r\ndata: ${completeStr.slice(splitAt)}`
    );

    const spy = vi.spyOn(aiHttpClient, 'post').mockResolvedValueOnce({
      data: Readable.from(chunks),
    });

    const tokens = [];
    const result = await streamInterviewQuestionWithAi({}, { onToken: (t) => tokens.push(t) });
    expect(tokens.join('')).toBe('Hi —');
    expect(result.question_data.question).toBe('How does UTF-8 — encoding work?');
    spy.mockRestore();
  });

  it('streamInterviewQuestionWithAi stops invoking onToken after error event', async () => {
    const stream = Readable.from([
      Buffer.from('event: error\n\ndata: ignored\n\n'),
      Buffer.from('event: error\ndata: {"code":"LLM_TIMEOUT","message":"Timed out","retryable":true}\n\n'),
      Buffer.from('event: token\ndata: {"token":"SHOULD_NOT_EMIT"}\n\n'),
    ]);
    // Put clean frames
    const cleanStream = Readable.from([
      Buffer.from('event: error\ndata: {"code":"LLM_TIMEOUT","message":"Timed out","retryable":true}\n\n'),
      Buffer.from('event: token\ndata: {"token":"SHOULD_NOT_EMIT"}\n\n'),
    ]);
    stream.destroy();

    const spy = vi.spyOn(aiHttpClient, 'post').mockResolvedValueOnce({ data: cleanStream });
    const tokens = [];
    await expect(
      streamInterviewQuestionWithAi({}, { onToken: (t) => tokens.push(t) })
    ).rejects.toMatchObject({
      code: 'AI_TIMEOUT',
      statusCode: 504,
      retryable: true,
    });
    expect(tokens).toEqual([]);
    spy.mockRestore();
  });
});

describe('Error Middleware Extended Cases', () => {
  it('returns 400 for malformed JSON body and includes requestId', async () => {
    const app = express();
    app.use(requestIdMiddleware);
    app.use(express.json());
    app.post('/echo', (req, res) => res.json(req.body));
    app.use(errorHandler);

    const res = await request(app)
      .post('/echo')
      .set('Content-Type', 'application/json')
      .set('X-Request-ID', 'trace-json-1')
      .send('{"broken":');

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_JSON');
    expect(res.body.requestId).toBe('trace-json-1');
    expect(res.headers['x-request-id']).toBe('trace-json-1');
  });

  it('includes code and retryable on AppError responses', async () => {
    const app = express();
    app.get('/fail', () => {
      throw new AppError('AI timed out', 504, [], {
        code: 'AI_TIMEOUT',
        retryable: true,
      });
    });
    app.use(errorHandler);

    const res = await request(app).get('/fail');
    expect(res.status).toBe(504);
    expect(res.body.code).toBe('AI_TIMEOUT');
    expect(res.body.retryable).toBe(true);
  });

  it('returns 401 for JWT errors', async () => {
    const app = express();
    app.get('/jwt', () => {
      const err = new Error('jwt expired');
      err.name = 'TokenExpiredError';
      throw err;
    });
    app.use(errorHandler);

    const res = await request(app).get('/jwt');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('TOKEN_EXPIRED');
  });
});
