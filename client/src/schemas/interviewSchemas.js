import { z } from 'zod';

export const INTERVIEW_TYPES = [
  'Technical Interview',
  'HR Interview',
  'Full Stack Developer',
  'Frontend Developer',
  'Backend Developer',
  'Python Developer',
  'AI/ML Developer',
  'Data Structures and Algorithms',
  'System Design',
  'Behavioral Interview',
];

export const createInterviewSchema = z.object({
  title: z.string().trim().min(3, 'Interview title must be at least 3 characters').max(150),
  jobRole: z.string().trim().min(2, 'Job role is required').max(120),
  interviewType: z.enum(INTERVIEW_TYPES),
  experienceLevel: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']),
  difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']),
  duration: z.coerce.number().int().min(5, 'Minimum 5 minutes').max(180, 'Maximum 180 minutes'),
  totalQuestions: z.coerce.number().int().min(1, 'At least 1 question').max(20, 'Maximum 20 questions'),
  technologiesText: z.string().max(400).optional(),
  useResume: z.boolean().default(false),
  resumeId: z.string().optional(),
  interviewMode: z.enum(['TEXT', 'VOICE', 'MIXED', 'CODING']),
});
