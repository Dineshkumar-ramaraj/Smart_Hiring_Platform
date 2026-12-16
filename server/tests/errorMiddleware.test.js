import { describe, it, expect } from 'vitest';
import request from 'supertest';
import express from 'express';
import { errorHandler } from '../src/middleware/errorMiddleware.js';

describe('Error Middleware Security', () => {
  it('sanitizes Prisma table-missing errors and never leaks internal ORM details', async () => {
    const app = express();
    app.get('/boom', () => {
      const err = new Error(
        "Invalid `prisma.user.findUnique()` invocation: The table `public.User` does not exist in the current database."
      );
      err.code = 'P2021';
      err.name = 'PrismaClientKnownRequestError';
      throw err;
    });
    app.use(errorHandler);

    const res = await request(app).get('/boom');
    expect(res.status).toBe(503);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe('Service is temporarily unavailable. Please try again shortly.');
    expect(res.body.message).not.toContain('prisma');
    expect(res.body.message).not.toContain('public.User');
  });

  it('never leaks raw unexpected 500 error messages', async () => {
    const app = express();
    app.get('/crash', () => {
      throw new Error('ECONNREFUSED postgresql://user:secret@localhost:5432/db');
    });
    app.use(errorHandler);

    const res = await request(app).get('/crash');
    expect(res.status).toBe(500);
    expect(res.body.message).toBe('An unexpected error occurred. Please try again.');
    expect(res.body.message).not.toContain('postgresql://');
  });
});
