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

const interviewQuestionResponseSchema = z.object({
  question_data: z.object({
    question: z.string().min(5),
    category: z.string().min(1),
    difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']),
    expected_concepts: z.array(z.string()).default([]),
    question_type: z.string().default('TECHNICAL'),
    is_follow_up: z.boolean().default(false),
  }),
  metadata: z.object({
    provider: z.string(),
    model: z.string(),
    prompt_version: z.string(),
  }),
});

const answerEvaluationResponseSchema = z.object({
  evaluation: z.object({
    overall_score: z.number().min(0).max(100),
    dimension_scores: z.record(z.string(), z.number()).default({}),
    strengths: z.array(z.string()).default([]),
    weaknesses: z.array(z.string()).default([]),
    missing_concepts: z.array(z.string()).default([]),
    incorrect_statements: z.array(z.string()).default([]),
    suggestions: z.array(z.string()).default([]),
    improved_answer: z.string().min(1),
    follow_up_suggestions: z.array(z.string()).default([]),
  }),
  metadata: z.object({
    provider: z.string(),
    model: z.string(),
    prompt_version: z.string(),
  }),
});

const codeReviewResponseSchema = z.object({
  review: z.object({
    code_quality_score: z.number().min(0).max(100),
    correctness_analysis: z.string().min(1),
    time_complexity: z.string(),
    space_complexity: z.string(),
    bugs: z.array(z.string()).default([]),
    optimization_suggestions: z.array(z.string()).default([]),
    best_practices: z.array(z.string()).default([]),
    improved_approach: z.string(),
    follow_up_questions: z.array(z.string()).default([]),
  }),
  metadata: z.object({
    provider: z.string(),
    model: z.string(),
    prompt_version: z.string(),
  }),
});

const reportGenerateResponseSchema = z.object({
  report: z.object({
    overall_score: z.number().min(0).max(100),
    category_scores: z.object({
      technical: z.number().min(0).max(100),
      communication: z.number().min(0).max(100),
      problem_solving: z.number().min(0).max(100),
      coding: z.number().min(0).max(100),
    }),
    strengths: z.array(z.string()).default([]),
    weaknesses: z.array(z.string()).default([]),
    missing_concepts: z.array(z.string()).default([]),
    recommendations: z
      .array(
        z.object({
          title: z.string(),
          description: z.string().default(''),
          priority: z.enum(['HIGH', 'MEDIUM', 'LOW']).default('MEDIUM'),
        })
      )
      .default([]),
    recommended_topics: z.array(z.string()).default([]),
    learning_roadmap: z
      .array(
        z.object({
          phase: z.string(),
          timeframe: z.string(),
          focus_areas: z.array(z.string()).default([]),
          action_items: z.array(z.string()).default([]),
        })
      )
      .default([]),
    summary: z.string().min(1),
  }),
  metadata: z.object({
    provider: z.string(),
    model: z.string(),
    prompt_version: z.string(),
  }),
});

const generateProblemResponseSchema = z.object({
  problem: z.object({
    title: z.string().min(3),
    slug: z.string().min(3),
    description: z.string().min(10),
    difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']),
    category: z.string().min(1),
    constraints: z.array(z.string()).default([]),
    sample_test_cases: z.array(
      z.object({ input: z.string(), expectedOutput: z.string() })
    ),
    hidden_test_cases: z.array(
      z.object({ input: z.string(), expectedOutput: z.string() })
    ),
    starter_code: z.record(z.string(), z.string()),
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

export async function streamInterviewQuestionWithAi(payload, { signal, onToken } = {}) {
  try {
    const response = await aiHttpClient.post('/ai/interview/question/stream', payload, {
      responseType: 'stream',
      signal,
    });

    return await new Promise((resolve, reject) => {
      let buffer = '';
      let finalPayload = null;

      response.data.on('data', (chunk) => {
        buffer += chunk.toString('utf8');
        const frames = buffer.split('\n\n');
        buffer = frames.pop() || '';

        for (const frame of frames) {
          const lines = frame.split('\n');
          let eventName = 'message';
          let dataLine = '';
          for (const line of lines) {
            if (line.startsWith('event:')) eventName = line.slice(6).trim();
            else if (line.startsWith('data:')) dataLine += line.slice(5).trim();
          }

          if (!dataLine) continue;
          try {
            const parsed = JSON.parse(dataLine);
            if (eventName === 'token' && parsed.token && onToken) {
              onToken(parsed.token);
            } else if (eventName === 'complete') {
              finalPayload = interviewQuestionResponseSchema.parse(parsed);
            } else if (eventName === 'error') {
              reject(new AppError(parsed.message || 'AI question stream failed', 502));
            }
          } catch (parseErr) {
            reject(
              parseErr instanceof AppError
                ? parseErr
                : new AppError('Malformed SSE frame from AI service', 502)
            );
          }
        }
      });

      response.data.on('end', () => {
        if (!finalPayload) {
          return reject(new AppError('AI question stream ended unexpectedly', 502));
        }
        return resolve(finalPayload);
      });

      response.data.on('error', (err) => {
        if (err.name === 'CanceledError' || signal?.aborted) {
          return reject(new AppError('Request cancelled by client', 499));
        }
        return reject(new AppError('AI question stream interrupted', 502));
      });
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (error.name === 'CanceledError' || signal?.aborted) {
      throw new AppError('Request cancelled by client', 499);
    }
    if (error.code === 'ECONNABORTED') {
      throw new AppError('AI service timed out while generating question', 504);
    }
    throw new AppError('AI interview question service is unavailable', 502);
  }
}

export async function evaluateAnswerWithAi(payload) {
  try {
    const response = await aiHttpClient.post('/ai/interview/evaluate', payload);
    return answerEvaluationResponseSchema.parse(response.data);
  } catch (error) {
    if (error.name === 'ZodError') {
      throw new AppError('AI service returned an invalid answer evaluation payload', 502);
    }
    if (error.code === 'ECONNABORTED') {
      throw new AppError('AI service timed out while evaluating answer', 504);
    }
    throw new AppError(
      error.response?.data?.detail || 'AI answer evaluation service is unavailable',
      502
    );
  }
}

export async function reviewCodeWithAi(payload) {
  try {
    const response = await aiHttpClient.post('/ai/code/review', payload);
    return codeReviewResponseSchema.parse(response.data);
  } catch (error) {
    if (error.name === 'ZodError') {
      throw new AppError('AI service returned an invalid code review payload', 502);
    }
    if (error.code === 'ECONNABORTED') {
      throw new AppError('AI service timed out while reviewing code', 504);
    }
    throw new AppError(
      error.response?.data?.detail || 'AI code review service is unavailable',
      502
    );
  }
}

export async function generateReportWithAi(payload) {
  try {
    const response = await aiHttpClient.post('/ai/report/generate', payload);
    return reportGenerateResponseSchema.parse(response.data);
  } catch (error) {
    if (error.name === 'ZodError') {
      throw new AppError('AI service returned an invalid report payload', 502);
    }
    if (error.code === 'ECONNABORTED') {
      throw new AppError('AI service timed out while generating report', 504);
    }
    throw new AppError(
      error.response?.data?.detail || 'AI report generation service is unavailable',
      502
    );
  }
}

export async function generateCodingProblemWithAi(payload) {
  try {
    const response = await aiHttpClient.post('/ai/code/generate-problem', payload);
    return generateProblemResponseSchema.parse(response.data);
  } catch (error) {
    if (error.name === 'ZodError') {
      throw new AppError('AI service returned an invalid coding problem payload', 502);
    }
    if (error.code === 'ECONNABORTED') {
      throw new AppError('AI service timed out while generating coding problem', 504);
    }
    throw new AppError(
      error.response?.data?.detail || 'AI coding problem generator is unavailable',
      502
    );
  }
}
