import { z } from 'zod';

export const resumeIdParamSchema = {
  params: z.object({
    id: z.string().uuid('Invalid resume ID'),
  }),
};

export const listResumesQuerySchema = {
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  }),
};

export const analyzeResumeSchema = {
  params: z.object({
    id: z.string().uuid('Invalid resume ID'),
  }),
  body: z.object({
    targetRole: z.string().trim().max(120).optional().nullable(),
  }),
};
