import { z } from 'zod';
import {
  DIFFICULTY_LEVELS,
  EXPERIENCE_LEVELS,
  INTERVIEW_MODES,
  INTERVIEW_TYPES,
} from '../constants/interviewTypes.js';

export const createInterviewSchema = {
  body: z.object({
    title: z.string().trim().min(3, 'Interview title must be at least 3 characters').max(150),
    jobRole: z.string().trim().min(2, 'Job role is required').max(120),
    interviewType: z.enum(INTERVIEW_TYPES),
    experienceLevel: z.enum(EXPERIENCE_LEVELS).default('INTERMEDIATE'),
    difficulty: z.enum(DIFFICULTY_LEVELS).default('INTERMEDIATE'),
    duration: z.coerce.number().int().min(5).max(180).default(30),
    totalQuestions: z.coerce.number().int().min(1).max(20).default(5),
    technologies: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
    useResume: z.boolean().default(false),
    resumeId: z.string().uuid('Invalid resume ID').nullable().optional(),
    interviewMode: z.enum(INTERVIEW_MODES).default('TEXT'),
  }),
};

export const interviewIdParamSchema = {
  params: z.object({
    id: z.string().uuid('Invalid interview ID'),
  }),
};

export const listInterviewsQuerySchema = {
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
    search: z.string().trim().max(100).optional(),
    role: z.string().trim().max(100).optional(),
    difficulty: z.enum(DIFFICULTY_LEVELS).optional(),
    status: z.enum(['DRAFT', 'IN_PROGRESS', 'COMPLETED', 'INTERRUPTED']).optional(),
    from: z.string().optional(),
    to: z.string().optional(),
  }),
};

export const submitAnswerSchema = {
  params: z.object({
    id: z.string().uuid('Invalid interview ID'),
  }),
  body: z.object({
    questionId: z.string().uuid('Invalid question ID'),
    answerText: z
      .string()
      .trim()
      .min(2, 'Answer must contain at least 2 characters')
      .max(15000),
    answerMode: z.enum(['TEXT', 'VOICE']).default('TEXT'),
  }),
};
