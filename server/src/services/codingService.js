import crypto from 'node:crypto';
import { codingRepository } from '../repositories/postgres/codingRepository.js';
import { interviewRepository } from '../repositories/postgres/interviewRepository.js';
import { aiLogRepository } from '../repositories/mongo/aiLogRepository.js';
import { executeTestCaseWithJudge0 } from '../integrations/judge0/judge0Client.js';
import {
  generateCodingProblemWithAi,
  reviewCodeWithAi,
} from '../integrations/ai/aiClient.js';
import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';

const TEST_CONCURRENCY = 2;

function mapTokenUsage(meta) {
  const usage = meta?.token_usage;
  if (!usage) return {};
  return {
    promptTokens: usage.prompt_tokens || 0,
    completionTokens: usage.completion_tokens || 0,
    totalTokens: usage.total_tokens || 0,
  };
}

function logAiWorkflowFailure(context, err) {
  if (env.NODE_ENV === 'test') return;
  console.warn(`[AI Workflow] ${context} failed`, {
    code: err?.code || null,
    statusCode: err?.statusCode || null,
    message: err?.message || 'Unknown error',
  });
}

function determineOverallStatus(results) {
  if (results.length === 0) return 'INTERNAL_ERROR';
  if (results.every((r) => r.passed)) return 'ACCEPTED';
  const firstFailure = results.find((r) => !r.passed);
  return firstFailure?.status || 'WRONG_ANSWER';
}

async function runSingleCase(tc, index, { language, sourceCode, isHidden }) {
  const execResult = await executeTestCaseWithJudge0({
    language,
    sourceCode,
    stdin: tc.input || '',
    expectedOutput: tc.expectedOutput || '',
  });

  return {
    testCaseIndex: index,
    isHidden,
    status: execResult.status,
    stdout: isHidden ? null : execResult.stdout,
    stderr: isHidden ? null : execResult.stderr,
    compileOutput: execResult.compileOutput || null,
    executionTime: execResult.executionTime,
    memoryUsed: execResult.memoryUsed,
    passed: execResult.passed,
    ...(isHidden
      ? {}
      : {
          input: tc.input,
          expectedOutput: tc.expectedOutput,
        }),
  };
}

async function executeTestSuite({ testCases, language, sourceCode, isHidden }) {
  if (testCases.length === 0) return [];

  // Run the first test case solo so compilation errors short-circuit immediately
  const first = await runSingleCase(testCases[0], 0, { language, sourceCode, isHidden });
  const results = [first];
  if (first.status === 'COMPILATION_ERROR' || testCases.length === 1) {
    return results;
  }

  let nextIdx = 1;
  let compileErrorSeen = false;
  const remainingResults = new Array(testCases.length - 1);

  async function worker() {
    while (!compileErrorSeen) {
      const idx = nextIdx;
      if (idx >= testCases.length) return;
      nextIdx += 1;
      const res = await runSingleCase(testCases[idx], idx, { language, sourceCode, isHidden });
      remainingResults[idx - 1] = res;
      if (res.status === 'COMPILATION_ERROR') {
        compileErrorSeen = true;
      }
    }
  }

  const workers = [];
  const workerCount = Math.min(TEST_CONCURRENCY, testCases.length - 1);
  for (let w = 0; w < workerCount; w += 1) {
    workers.push(worker());
  }
  await Promise.all(workers);

  for (const r of remainingResults) {
    if (r) results.push(r);
  }
  return results;
}

function sanitizeSubmissionResponse(submission) {
  return {
    id: submission.id,
    problemId: submission.problemId,
    interviewId: submission.interviewId,
    language: submission.language,
    sourceCode: submission.sourceCode,
    executionStatus: submission.executionStatus,
    passedCount: submission.passedCount,
    totalCount: submission.totalCount,
    evaluation: submission.evaluation,
    submittedAt: submission.submittedAt,
    problem: submission.problem || undefined,
    testResults: (submission.testResults || []).map((tr) => ({
      id: tr.id,
      testCaseIndex: tr.testCaseIndex,
      isHidden: tr.isHidden,
      status: tr.status,
      stdout: tr.isHidden ? null : tr.stdout,
      stderr: tr.isHidden ? null : tr.stderr,
      compileOutput: tr.compileOutput,
      executionTime: tr.executionTime,
      memoryUsed: tr.memoryUsed,
      passed: tr.passed,
    })),
  };
}

async function generateAndPersistReview({ submission, problem, combinedResults, userId, interviewId, requestId }) {
  const times = combinedResults.map((r) => r.executionTime).filter((t) => typeof t === 'number');
  const memories = combinedResults.map((r) => r.memoryUsed).filter((m) => typeof m === 'number');

  const startedAt = Date.now();
  try {
    const aiReview = await reviewCodeWithAi(
      {
        problem_description: problem.description,
        language: submission.language,
        source_code: submission.sourceCode,
        verified_test_results: {
          execution_status: submission.executionStatus,
          passed_count: submission.passedCount,
          total_count: submission.totalCount,
          failed_cases_summary: combinedResults
            .filter((r) => !r.passed)
            .map((r) => `Test #${r.testCaseIndex + 1}: ${r.status}`),
        },
        execution_metadata: {
          max_execution_time: times.length ? Math.max(...times) : null,
          max_memory_kb: memories.length ? Math.max(...memories) : null,
        },
      },
      { requestId }
    );

    const updated = await codingRepository.saveSubmissionReview(submission.id, aiReview.review);
    await aiLogRepository.recordInteraction({
      userId,
      interviewId,
      taskType: 'CODE_REVIEW',
      provider: aiReview.metadata.provider,
      model: aiReview.metadata.model,
      promptVersion: aiReview.metadata.prompt_version,
      tokenUsage: mapTokenUsage(aiReview.metadata),
      processingTimeMs: Date.now() - startedAt,
      status: 'SUCCESS',
    });
    return updated;
  } catch (error) {
    const processingTimeMs = Date.now() - startedAt;
    await Promise.allSettled([
      aiLogRepository.recordInteraction({
        userId,
        interviewId,
        taskType: 'CODE_REVIEW',
        provider: 'unknown',
        model: 'unknown',
        promptVersion: 'code-review-v1.0',
        processingTimeMs,
        status: error?.code === 'AI_TIMEOUT' ? 'RETRY_EXHAUSTED' : 'FAILED',
      }),
      aiLogRepository.recordGenerationLog({
        taskType: 'CODE_REVIEW',
        processingTimeMs,
        errorMetadata: {
          code: error?.code || 'AI_UNAVAILABLE',
          message: error?.message,
          statusCode: error?.statusCode || 502,
          requestId,
        },
      }),
    ]);
    throw error;
  }
}

export const codingService = {
  async listProblems(query) {
    return codingRepository.listProblems(query);
  },

  async getProblemById(id) {
    const problem = await codingRepository.findPublicProblemById(id);
    if (!problem) {
      throw new AppError('Coding problem not found', 404, [], { code: 'NOT_FOUND', retryable: false });
    }
    return problem;
  },

  async generateProblem({ userId, topic, difficulty, requestId = null }) {
    const existing = await codingRepository.listProblems({ page: 1, limit: 20 });
    const existingTitles = (existing.items || []).map((p) => p.title);

    const startedAt = Date.now();
    let aiRes;
    try {
      aiRes = await generateCodingProblemWithAi(
        {
          topic,
          difficulty,
          existing_titles: existingTitles,
        },
        { requestId }
      );
    } catch (error) {
      const processingTimeMs = Date.now() - startedAt;
      logAiWorkflowFailure('generateProblem', error);
      await Promise.allSettled([
        aiLogRepository.recordInteraction({
          userId,
          taskType: 'PROBLEM_GEN',
          provider: 'unknown',
          model: 'unknown',
          promptVersion: 'code-gen-problem-v1.0',
          processingTimeMs,
          status: error?.code === 'AI_TIMEOUT' ? 'RETRY_EXHAUSTED' : 'FAILED',
        }),
        aiLogRepository.recordGenerationLog({
          taskType: 'PROBLEM_GEN',
          processingTimeMs,
          errorMetadata: {
            code: error?.code || 'AI_UNAVAILABLE',
            message: error?.message,
            statusCode: error?.statusCode || 502,
            requestId,
          },
        }),
      ]);
      throw error;
    }

    const p = aiRes.problem;
    const uniqueSlug = `${p.slug}-${crypto.randomUUID().slice(0, 6)}`;
    const created = await codingRepository.createProblem({
      slug: uniqueSlug,
      title: p.title,
      description: p.description,
      difficulty: p.difficulty,
      category: p.category,
      supportedLanguages: Object.keys(p.starter_code),
      sampleTestCases: p.sample_test_cases,
      hiddenTestCases: p.hidden_test_cases,
      constraints: p.constraints,
      starterCode: p.starter_code,
    });

    await aiLogRepository.recordInteraction({
      userId,
      taskType: 'PROBLEM_GEN',
      provider: aiRes.metadata.provider,
      model: aiRes.metadata.model,
      promptVersion: aiRes.metadata.prompt_version,
      tokenUsage: mapTokenUsage(aiRes.metadata),
      processingTimeMs: Date.now() - startedAt,
      status: 'SUCCESS',
    });

    return created;
  },

  async runSampleTests({ problemId, language, sourceCode }) {
    const problem = await codingRepository.findPublicProblemById(problemId);
    if (!problem) {
      throw new AppError('Coding problem not found', 404, [], { code: 'NOT_FOUND', retryable: false });
    }
    if (!problem.supportedLanguages.includes(language)) {
      throw new AppError(`Language "${language}" is not enabled for this problem`, 400, [], {
        retryable: false,
      });
    }

    const sampleCases = Array.isArray(problem.sampleTestCases) ? problem.sampleTestCases : [];
    const results = await executeTestSuite({
      testCases: sampleCases,
      language,
      sourceCode,
      isHidden: false,
    });

    const passedCount = results.filter((r) => r.passed).length;
    const executionStatus = determineOverallStatus(results);

    return {
      executionStatus,
      passedCount,
      totalCount: sampleCases.length,
      results,
    };
  },

  async submitSolution({ userId, problemId, interviewId = null, language, sourceCode, requestId = null }) {
    const problem = await codingRepository.findProblemWithAllTestsById(problemId);
    if (!problem) {
      throw new AppError('Coding problem not found', 404, [], { code: 'NOT_FOUND', retryable: false });
    }
    if (!problem.supportedLanguages.includes(language)) {
      throw new AppError(`Language "${language}" is not enabled for this problem`, 400, [], {
        retryable: false,
      });
    }
    if (interviewId) {
      const ownedInterview = await interviewRepository.findByIdForUser(interviewId, userId);
      if (!ownedInterview) {
        throw new AppError('Referenced interview not found', 404, [], {
          code: 'NOT_FOUND',
          retryable: false,
        });
      }
    }

    const sampleCases = Array.isArray(problem.sampleTestCases) ? problem.sampleTestCases : [];
    const hiddenCases = Array.isArray(problem.hiddenTestCases) ? problem.hiddenTestCases : [];

    const sampleResults = await executeTestSuite({
      testCases: sampleCases,
      language,
      sourceCode,
      isHidden: false,
    });

    let hiddenResults = [];
    const compiledCleanly = !sampleResults.some((r) => r.status === 'COMPILATION_ERROR');
    if (compiledCleanly && hiddenCases.length > 0) {
      const rawHidden = await executeTestSuite({
        testCases: hiddenCases,
        language,
        sourceCode,
        isHidden: true,
      });
      hiddenResults = rawHidden.map((r, idx) => ({
        ...r,
        testCaseIndex: sampleCases.length + idx,
      }));
    }

    const combinedResults = [...sampleResults, ...hiddenResults];
    const totalCount = sampleCases.length + hiddenCases.length;
    const passedCount = combinedResults.filter((r) => r.passed).length;
    const executionStatus =
      passedCount === totalCount && combinedResults.length === totalCount
        ? 'ACCEPTED'
        : determineOverallStatus(combinedResults);

    let submission = await codingRepository.createSubmissionWithResults({
      userId,
      problemId,
      interviewId,
      language,
      sourceCode,
      executionStatus,
      passedCount,
      totalCount,
      testResults: combinedResults,
    });

    let reviewUnavailable = false;
    try {
      submission = await generateAndPersistReview({
        submission,
        problem,
        combinedResults,
        userId,
        interviewId,
        requestId,
      });
    } catch (error) {
      logAiWorkflowFailure('submitSolution.review', error);
      reviewUnavailable = true;
    }

    return {
      submission: sanitizeSubmissionResponse(submission),
      reviewUnavailable,
    };
  },

  async retryReview(submissionId, userId, requestId = null) {
    const submission = await codingRepository.findSubmissionByIdForUser(submissionId, userId);
    if (!submission) {
      throw new AppError('Submission not found', 404, [], { code: 'NOT_FOUND', retryable: false });
    }
    if (submission.evaluation) {
      return {
        submission: sanitizeSubmissionResponse(submission),
        reviewUnavailable: false,
      };
    }

    const problem =
      submission.problem || (await codingRepository.findPublicProblemById(submission.problemId));
    if (!problem) {
      throw new AppError('Associated coding problem not found', 404, [], {
        code: 'NOT_FOUND',
        retryable: false,
      });
    }

    const updated = await generateAndPersistReview({
      submission,
      problem,
      combinedResults: submission.testResults || [],
      userId,
      interviewId: submission.interviewId,
      requestId,
    });
    return {
      submission: sanitizeSubmissionResponse(updated),
      reviewUnavailable: false,
    };
  },

  async getSubmissionById(id, userId) {
    const submission = await codingRepository.findSubmissionByIdForUser(id, userId);
    if (!submission) {
      throw new AppError('Submission not found', 404, [], { code: 'NOT_FOUND', retryable: false });
    }
    return sanitizeSubmissionResponse(submission);
  },
};
