import { z } from 'zod';
import { SUPPORTED_LANGUAGE_KEYS } from '../constants/judge0Languages.js';

export const listProblemsQuerySchema = {
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(12),
    difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).optional(),
    category: z.string().trim().max(80).optional(),
    search: z.string().trim().max(100).optional(),
  }),
};

export const problemIdParamSchema = {
  params: z.object({
    id: z.string().uuid('Invalid coding problem ID'),
  }),
};

export const submissionIdParamSchema = {
  params: z.object({
    id: z.string().uuid('Invalid submission ID'),
  }),
};

export const executeCodeSchema = {
  body: z.object({
    problemId: z.string().uuid('Invalid coding problem ID'),
    language: z.enum(SUPPORTED_LANGUAGE_KEYS),
    sourceCode: z
      .string()
      .min(1, 'Source code cannot be empty')
      .max(30000, 'Source code exceeds maximum size'),
    interviewId: z.string().uuid().nullable().optional(),
  }),
};

export const generateProblemSchema = {
  body: z.object({
    topic: z.string().trim().min(2, 'Topic must be at least 2 characters').max(80),
    difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).default('INTERMEDIATE'),
  }),
};
