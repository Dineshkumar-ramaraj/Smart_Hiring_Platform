import axios from 'axios';
import { env } from '../../config/env.js';
import { getJudge0LanguageId } from '../../constants/judge0Languages.js';
import { AppError } from '../../utils/AppError.js';

function toBase64(text) {
  return Buffer.from(String(text ?? ''), 'utf8').toString('base64');
}

function fromBase64(encoded) {
  if (!encoded) return '';
  try {
    return Buffer.from(encoded, 'base64').toString('utf8');
  } catch {
    return String(encoded);
  }
}

function normalizeJudge0Status(statusId) {
  if (statusId === 3) return 'ACCEPTED';
  if (statusId === 4) return 'WRONG_ANSWER';
  if (statusId === 5) return 'TIME_LIMIT_EXCEEDED';
  if (statusId === 6) return 'COMPILATION_ERROR';
  if (statusId >= 7 && statusId <= 12) return 'RUNTIME_ERROR';
  return 'INTERNAL_ERROR';
}

function buildHeaders() {
  const headers = { 'Content-Type': 'application/json' };
  if (env.JUDGE0_API_KEY) {
    headers['X-RapidAPI-Key'] = env.JUDGE0_API_KEY;
  }
  if (env.JUDGE0_API_HOST) {
    headers['X-RapidAPI-Host'] = env.JUDGE0_API_HOST;
  }
  return headers;
}

export function isJudge0Configured() {
  return Boolean((env.JUDGE0_API_URL || '').trim());
}

export async function executeTestCaseWithJudge0({
  language,
  sourceCode,
  stdin = '',
  expectedOutput = '',
}) {
  if (!isJudge0Configured()) {
    throw new AppError(
      'Code execution service (Judge0) is not configured on this server.',
      503,
      [],
      { code: 'JUDGE0_NOT_CONFIGURED', retryable: false }
    );
  }

  const languageId = getJudge0LanguageId(language);
  if (!languageId) {
    throw new AppError(`Unsupported programming language: ${language}`, 400, [], {
      code: 'UNSUPPORTED_LANGUAGE',
      retryable: false,
    });
  }

  try {
    const response = await axios.post(
      `${env.JUDGE0_API_URL.replace(/\/$/, '')}/submissions?base64_encoded=true&wait=true`,
      {
        language_id: languageId,
        source_code: toBase64(sourceCode),
        stdin: toBase64(stdin),
        expected_output: toBase64(expectedOutput),
        cpu_time_limit: 5,
        wall_time_limit: 10,
        memory_limit: 262144,
      },
      {
        headers: buildHeaders(),
        timeout: 15000,
      }
    );

    const data = response.data || {};
    const statusId = data.status?.id ?? 13;
    const normalizedStatus = normalizeJudge0Status(statusId);

    const stdout = fromBase64(data.stdout).trim();
    const stderr = fromBase64(data.stderr).trim();
    const compileOutput = fromBase64(data.compile_output).trim();
    const judgeMessage = fromBase64(data.message).trim();
    const passed = statusId === 3;

    const combinedStderr =
      !stderr && judgeMessage && (normalizedStatus === 'RUNTIME_ERROR' || normalizedStatus === 'TIME_LIMIT_EXCEEDED' || normalizedStatus === 'INTERNAL_ERROR')
        ? judgeMessage
        : stderr;

    return {
      status: normalizedStatus,
      statusDescription: data.status?.description || normalizedStatus,
      stdout,
      stderr: combinedStderr,
      compileOutput,
      message: judgeMessage || null,
      executionTime: data.time ? Number(data.time) : null,
      memoryUsed: data.memory ? Number(data.memory) : null,
      passed,
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      throw new AppError('Code execution timed out waiting for Judge0.', 504, [], {
        code: 'JUDGE0_TIMEOUT',
        retryable: true,
        causeDetail: error.message,
      });
    }
    const status = error.response?.status;
    if (status === 401 || status === 403) {
      throw new AppError(
        'Code execution service authentication failed. Check JUDGE0_API_KEY.',
        502,
        [],
        { code: 'JUDGE0_AUTH_ERROR', retryable: false, causeDetail: `status ${status}` }
      );
    }
    if (status === 429) {
      throw new AppError(
        'Code execution quota exceeded. Please try again later.',
        429,
        [],
        { code: 'JUDGE0_RATE_LIMITED', retryable: true }
      );
    }
    if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND' || !error.response) {
      throw new AppError(
        'Code execution service is currently unreachable.',
        503,
        [],
        { code: 'JUDGE0_UNAVAILABLE', retryable: true, causeDetail: error.code || error.message }
      );
    }
    throw new AppError('Code execution service is temporarily unavailable.', 502, [], {
      code: 'JUDGE0_UNAVAILABLE',
      retryable: true,
      causeDetail: error.message,
    });
  }
}
