import { z } from 'zod';

export const updateProfileSchema = {
  body: z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100).optional(),
    experienceLevel: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).optional(),
    preferredRoles: z.array(z.string().trim().min(1).max(80)).max(15).optional(),
    technicalSkills: z.array(z.string().trim().min(1).max(60)).max(40).optional(),
    bio: z.string().trim().max(500).nullable().optional(),
    interviewPreferences: z
      .object({
        defaultDifficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).optional(),
        defaultMode: z.enum(['TEXT', 'VOICE', 'MIXED', 'CODING']).optional(),
        voiceAutoPlay: z.boolean().optional(),
      })
      .optional(),
  }),
};

export const changePasswordSchema = {
  body: z
    .object({
      currentPassword: z.string().min(1, 'Current password is required'),
      newPassword: z
        .string()
        .min(8, 'New password must be at least 8 characters')
        .max(128)
        .regex(/[A-Z]/, 'Password must include at least one uppercase letter')
        .regex(/[a-z]/, 'Password must include at least one lowercase letter')
        .regex(/[0-9]/, 'Password must include at least one number'),
      confirmNewPassword: z.string().min(1, 'Please confirm your new password'),
    })
    .refine((data) => data.newPassword === data.confirmNewPassword, {
      message: 'New passwords do not match',
      path: ['confirmNewPassword'],
    }),
};

export const sessionIdParamSchema = {
  params: z.object({
    sessionId: z.string().uuid('Invalid session ID'),
  }),
};
