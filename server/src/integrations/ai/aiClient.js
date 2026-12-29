import { StringDecoder } from 'node:string_decoder';
import axios from 'axios';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { SUPPORTED_LANGUAGE_KEYS } from '../../constants/judge0Languages.js';
import { AppError } from '../../utils/AppError.js';

export const aiHttpClient = axios.create({
  baseURL: env.AI_SERVICE_URL,
  timeout: env.AI_REQUEST_TIMEOUT_MS,
  headers: {
    'Content-Type': 'application/json',
    'X-Internal-Secret': env.AI_INTERNAL_SECRET,
  },
});

const metadataSchema = z.object({
  provider: z.string(),
  model: z.string(),
  prompt_version: z.string(),
  token_usage: z
    .object({
      prompt_tokens: z.number().optional().default(0),
      completion_tokens: z.number().optional().default(0),
      total_tokens: z.number().optional().default(0),
    })
    .nullable()
    .optional(),
  retry_count: z.number().optional().default(0),
  latency_ms: z.number().nullable().optional(),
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
  metadata: metadataSchema,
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
  metadata: metadataSchema,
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
  metadata: metadataSchema,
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
  metadata: metadataSchema,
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
  metadata: metadataSchema,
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
  metadata: metadataSchema,
});

function buildRequestHeaders(requestId) {
  if (!requestId) return undefined;
  return { 'X-Request-ID': requestId };
}

async function readErrorBody(data) {
  if (!data) return null;
  if (typeof data === 'object' && typeof data.on === 'function') {
    return new Promise((resolve) => {
      const chunks = [];
      let total = 0;
      const limit = 16 * 1024;
      data.on('data', (chunk) => {
        if (total < limit) {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          total += chunk.length;
        }
      });
      data.on('end', () => {
        try {
          resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
        } catch {
          resolve(null);
        }
      });
      data.on('error', () => resolve(null));
    });
  }
  if (typeof data === 'string') {
    try {
      return JSON.parse(data);
    } catch {
      return { detail: data };
    }
  }
  return data;
}

export async function mapAiError(error, contextMessage = 'AI service is unavailable') {
  if (error instanceof AppError) return error;

  if (error?.name === 'ZodError') {
    return new AppError(
      'AI service returned an unexpected response format. Please retry.',
      502,
      [],
      { code: 'AI_BAD_RESPONSE', retryable: true, causeDetail: error.message }
    );
  }

  if (error?.name === 'CanceledError') {
    return new AppError('Request cancelled by client', 499, [], {
      code: 'REQUEST_CANCELLED',
      retryable: false,
    });
  }

  if (error?.code === 'ECONNABORTED' || error?.code === 'ETIMEDOUT') {
    return new AppError(
      `AI service timed out (${contextMessage}). Please try again.`,
      504,
      [],
      { code: 'AI_TIMEOUT', retryable: true, causeDetail: error.message }
    );
  }

  if (
    error?.code === 'ECONNREFUSED' ||
    error?.code === 'ENOTFOUND' ||
    error?.code === 'EAI_AGAIN' ||
    (!error?.response && error?.request)
  ) {
    return new AppError(
      'AI service is currently unreachable. Please ensure the AI service is running.',
      503,
      [],
      { code: 'AI_UNREACHABLE', retryable: true, causeDetail: error.code || error.message }
    );
  }

  const status = error?.response?.status;
  const body = await readErrorBody(error?.response?.data);
  const upstreamError = body?.error && typeof body.error === 'object' ? body.error : null;
  const upstreamCode = upstreamError?.code || null;
  const upstreamMessage =
    upstreamError?.message ||
    (typeof body?.detail === 'string' ? body.detail : null) ||
    null;
  const upstreamRetryable =
    typeof upstreamError?.retryable === 'boolean' ? upstreamError.retryable : undefined;

  if (status === 401 || status === 403) {
    return new AppError(
      'AI service internal authentication failed. Check server configuration.',
      502,
      [],
      {
        code: 'AI_AUTH_MISCONFIGURED',
        retryable: false,
        causeDetail: upstreamMessage || `upstream status ${status}`,
      }
    );
  }

  if (upstreamCode === 'LLM_AUTH_ERROR') {
    return new AppError(
      'AI provider rejected credentials. Please check LLM_API_KEY configuration.',
      502,
      [],
      { code: 'AI_AUTH_MISCONFIGURED', retryable: false, causeDetail: upstreamMessage }
    );
  }

  if (upstreamCode === 'LLM_CONFIG_ERROR') {
    return new AppError(
      'AI service is not configured with a valid LLM API key.',
      503,
      [],
      { code: 'AI_NOT_CONFIGURED', retryable: false, causeDetail: upstreamMessage }
    );
  }

  if (status === 429 || upstreamCode === 'LLM_RATE_LIMIT') {
    return new AppError(
      'AI service is temporarily rate-limited. Please wait a moment and retry.',
      429,
      [],
      { code: 'AI_RATE_LIMITED', retryable: true, causeDetail: upstreamMessage }
    );
  }

  if (status === 504 || upstreamCode === 'LLM_TIMEOUT') {
    return new AppError(
      `AI service timed out (${contextMessage}). Please try again.`,
      504,
      [],
      { code: 'AI_TIMEOUT', retryable: true, causeDetail: upstreamMessage }
    );
  }

  if (status === 503) {
    return new AppError(
      upstreamMessage || 'AI service is temporarily unavailable.',
      503,
      [],
      {
        code: upstreamCode === 'LLM_CONFIG_ERROR' ? 'AI_NOT_CONFIGURED' : 'AI_UNAVAILABLE',
        retryable: upstreamRetryable ?? true,
        causeDetail: upstreamMessage,
      }
    );
  }

  if (upstreamCode === 'LLM_INVALID_RESPONSE' || upstreamCode === 'LLM_CONTENT_FILTERED') {
    return new AppError(
      upstreamMessage || 'AI provider returned an unusable response. Please retry.',
      502,
      [],
      {
        code: 'AI_BAD_RESPONSE',
        retryable: upstreamRetryable ?? (upstreamCode === 'LLM_INVALID_RESPONSE'),
        causeDetail: upstreamMessage,
      }
    );
  }

  return new AppError(
    upstreamMessage || contextMessage,
    502,
    [],
    {
      code: 'AI_UNAVAILABLE',
      retryable: upstreamRetryable ?? true,
      causeDetail: upstreamMessage || error?.message,
    }
  );
}

export async function checkAiServiceHealth() {
  try {
    const response = await aiHttpClient.get('/health', { timeout: 3000 });
    return {
      status: 'up',
      provider: response.data?.provider || 'unknown',
      model: response.data?.model || 'unknown',
      llmConfigured: Boolean(response.data?.llm_configured),
      llmStatus: response.data?.llm_status || (response.data?.llm_configured ? 'configured' : 'not_configured'),
    };
  } catch (error) {
    return {
      status: 'down',
      llmConfigured: false,
      llmStatus: 'unreachable',
      message: error.code === 'ECONNABORTED' ? 'Health check timed out' : 'AI service unreachable',
    };
  }
}

export async function parseResumeWithAi({ extractedText, targetRole, requestId = null }) {
  try {
    const response = await aiHttpClient.post(
      '/ai/resume/parse',
      {
        extracted_text: extractedText,
        target_role: targetRole || null,
      },
      { headers: buildRequestHeaders(requestId) }
    );
    return resumeAnalysisResponseSchema.parse(response.data);
  } catch (error) {
    throw await mapAiError(error, 'AI resume analysis service is unavailable');
  }
}

function mapStreamEventError(parsed) {
  const rawCode = parsed?.code || '';
  const message = parsed?.message || 'AI question stream failed';
  const retryable = typeof parsed?.retryable === 'boolean' ? parsed.retryable : true;

  if (rawCode === 'LLM_CONFIG_ERROR') {
    return new AppError(message, 503, [], { code: 'AI_NOT_CONFIGURED', retryable: false });
  }
  if (rawCode === 'LLM_AUTH_ERROR') {
    return new AppError(message, 502, [], { code: 'AI_AUTH_MISCONFIGURED', retryable: false });
  }
  if (rawCode === 'LLM_RATE_LIMIT') {
    return new AppError(message, 429, [], { code: 'AI_RATE_LIMITED', retryable: true });
  }
  if (rawCode === 'LLM_TIMEOUT') {
    return new AppError(message, 504, [], { code: 'AI_TIMEOUT', retryable: true });
  }
  return new AppError(message, 502, [], { code: 'AI_BAD_RESPONSE', retryable });
}

export async function streamInterviewQuestionWithAi(
  payload,
  { signal, onToken, requestId = null } = {}
) {
  try {
    const response = await aiHttpClient.post('/ai/interview/question/stream', payload, {
      responseType: 'stream',
      timeout: env.AI_STREAM_TIMEOUT_MS,
      signal,
      headers: buildRequestHeaders(requestId),
    });

    return await new Promise((resolve, reject) => {
      const decoder = new StringDecoder('utf8');
      let buffer = '';
      let finalPayload = null;
      let settled = false;

      const finishReject = (err) => {
        if (settled) return;
        settled = true;
        try {
          response.data.destroy?.();
        } catch {
          // ignore destroy errors
        }
        reject(err);
      };

      const finishResolve = (value) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };

      const processFrame = (frame) => {
        if (settled || !frame.trim()) return;
        const lines = frame.split('\n');
        let eventName = 'message';
        const dataLines = [];
        for (const line of lines) {
          if (line.startsWith('event:')) {
            eventName = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            dataLines.push(line.slice(5).trimStart());
          }
        }

        const rawData = dataLines.join('\n').trim();
        if (!rawData) return;

        let parsed;
        try {
          parsed = JSON.parse(rawData);
        } catch {
          finishReject(
            new AppError('Malformed SSE frame from AI service', 502, [], {
              code: 'AI_BAD_RESPONSE',
              retryable: true,
            })
          );
          return;
        }

        if (eventName === 'token' && parsed.token && onToken && !settled) {
          onToken(parsed.token);
        } else if (eventName === 'complete') {
          try {
            finalPayload = interviewQuestionResponseSchema.parse(parsed);
          } catch (zodErr) {
            finishReject(
              new AppError('AI service returned an invalid streamed question payload', 502, [], {
                code: 'AI_BAD_RESPONSE',
                retryable: true,
                causeDetail: zodErr.message,
              })
            );
          }
        } else if (eventName === 'error') {
          finishReject(mapStreamEventError(parsed));
        }
      };

      response.data.on('data', (chunk) => {
        if (settled) return;
        const text = decoder.write(chunk).replace(/\r\n/g, '\n');
        buffer += text;
        const frames = buffer.split('\n\n');
        buffer = frames.pop() || '';
        for (const frame of frames) {
          processFrame(frame);
          if (settled) break;
        }
      });

      response.data.on('end', () => {
        if (settled) return;
        const tail = decoder.end().replace(/\r\n/g, '\n');
        if (tail) buffer += tail;
        if (buffer.trim()) {
          for (const frame of buffer.split('\n\n')) {
            processFrame(frame);
            if (settled) return;
          }
        }
        if (!finalPayload) {
          finishReject(
            new AppError('AI question stream ended unexpectedly', 502, [], {
              code: 'AI_BAD_RESPONSE',
              retryable: true,
            })
          );
          return;
        }
        finishResolve(finalPayload);
      });

      response.data.on('error', (err) => {
        if (err.name === 'CanceledError' || signal?.aborted) {
          finishReject(
            new AppError('Request cancelled by client', 499, [], {
              code: 'REQUEST_CANCELLED',
              retryable: false,
            })
          );
          return;
        }
        finishReject(
          new AppError('AI question stream interrupted', 502, [], {
            code: 'AI_UNAVAILABLE',
            retryable: true,
            causeDetail: err.message,
          })
        );
      });
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (signal?.aborted) {
      throw new AppError('Request cancelled by client', 499, [], {
        code: 'REQUEST_CANCELLED',
        retryable: false,
      });
    }
    throw await mapAiError(error, 'AI interview question service is unavailable');
  }
}

export async function evaluateAnswerWithAi(payload, { requestId = null } = {}) {
  try {
    const response = await aiHttpClient.post('/ai/interview/evaluate', payload, {
      headers: buildRequestHeaders(requestId),
    });
    return answerEvaluationResponseSchema.parse(response.data);
  } catch (error) {
    throw await mapAiError(error, 'AI answer evaluation service is unavailable');
  }
}

export async function reviewCodeWithAi(payload, { requestId = null } = {}) {
  try {
    const response = await aiHttpClient.post('/ai/code/review', payload, {
      headers: buildRequestHeaders(requestId),
    });
    return codeReviewResponseSchema.parse(response.data);
  } catch (error) {
    throw await mapAiError(error, 'AI code review service is unavailable');
  }
}

export async function generateReportWithAi(payload, { requestId = null } = {}) {
  try {
    const response = await aiHttpClient.post('/ai/report/generate', payload, {
      headers: buildRequestHeaders(requestId),
    });
    return reportGenerateResponseSchema.parse(response.data);
  } catch (error) {
    throw await mapAiError(error, 'AI report generation service is unavailable');
  }
}

export async function generateCodingProblemWithAi(payload, { requestId = null } = {}) {
  try {
    const response = await aiHttpClient.post('/ai/code/generate-problem', payload, {
      headers: buildRequestHeaders(requestId),
    });
    const parsed = generateProblemResponseSchema.parse(response.data);
    const filteredStarterCode = {};
    for (const [lang, code] of Object.entries(parsed.problem.starter_code || {})) {
      const normalized = lang.toLowerCase().trim();
      if (SUPPORTED_LANGUAGE_KEYS.includes(normalized)) {
        filteredStarterCode[normalized] = code;
      }
    }
    if (Object.keys(filteredStarterCode).length === 0) {
      throw new AppError(
        'AI generated problem contained no supported programming languages.',
        502,
        [],
        { code: 'AI_BAD_RESPONSE', retryable: true }
      );
    }
    return {
      ...parsed,
      problem: {
        ...parsed.problem,
        starter_code: filteredStarterCode,
      },
    };
  } catch (error) {
    throw await mapAiError(error, 'AI coding problem generator is unavailable');
  }
}
