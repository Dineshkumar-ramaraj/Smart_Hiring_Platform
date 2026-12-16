import axios from 'axios';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';

export const aiHttpClient = axios.create({
  baseURL: env.AI_SERVICE_URL,
  timeout: env.AI_REQUEST_TIMEOUT_MS,
  headers: {
    'Content-Type': 'application/json',
    'X-Internal-Secret': env.AI_INTERNAL_SECRET,
  },
});

const resumeAnalysisResponseSchema = z.object({
  analysis: z.object({
    technical_skills: z.array(z.string()).default([]),
    programming_languages: z.array(z.string()).default([]),
    frameworks: z.array(z.string()).default([]),
    tools: z.array(z.string()).default([]),
    projects: z
      .array(
        z.object({
          name: z.string(),
          description: z.string().default(''),
          technologies: z.array(z.string()).default([]),
        })
      )
      .default([]),
    education: z
      .array(
        z.object({
          institution: z.string(),
          degree: z.string().default(''),
          year: z.string().default(''),
        })
      )
      .default([]),
    work_experience: z
      .array(
        z.object({
          company: z.string(),
          role: z.string().default(''),
          duration: z.string().default(''),
          highlights: z.array(z.string()).default([]),
        })
      )
      .default([]),
    strengths: z.array(z.string()).default([]),
    missing_skills: z.array(z.string()).default([]),
    summary: z.string(),
  }),
  metadata: z.object({
    provider: z.string(),
    model: z.string(),
    prompt_version: z.string(),
  }),
});

export async function checkAiServiceHealth() {
  try {
    const response = await aiHttpClient.get('/health', { timeout: 3000 });
    return {
      status: 'up',
      provider: response.data?.provider || 'unknown',
      model: response.data?.model || 'unknown',
    };
  } catch (error) {
    return {
      status: 'down',
      message: error.message,
    };
  }
}

export async function parseResumeWithAi({ extractedText, targetRole }) {
  try {
    const response = await aiHttpClient.post('/ai/resume/parse', {
      extracted_text: extractedText,
      target_role: targetRole || null,
    });
    return resumeAnalysisResponseSchema.parse(response.data);
  } catch (error) {
    if (error.name === 'ZodError') {
      throw new AppError('AI service returned an invalid resume analysis payload', 502);
    }
    if (error.code === 'ECONNABORTED') {
      throw new AppError('AI service timed out while analyzing resume', 504);
    }
    throw new AppError(
      error.response?.data?.detail || 'AI resume analysis service is unavailable',
      502
    );
  }
}
