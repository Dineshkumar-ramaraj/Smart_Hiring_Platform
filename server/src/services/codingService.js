import crypto from 'node:crypto';
import { codingRepository } from '../repositories/postgres/codingRepository.js';
import { aiLogRepository } from '../repositories/mongo/aiLogRepository.js';
import { executeTestCaseWithJudge0 } from '../integrations/judge0/judge0Client.js';
import {
  generateCodingProblemWithAi,
  reviewCodeWithAi,
} from '../integrations/ai/aiClient.js';
import { AppError } from '../utils/AppError.js';

function determineOverallStatus(results) {
  if (results.length === 0) return 'INTERNAL_ERROR';
  if (results.every((r) => r.passed)) return 'ACCEPTED';
  const firstFailure = results.find((r) => !r.passed);
  return firstFailure?.status || 'WRONG_ANSWER';
}

async function executeTestSuite({ testCases, language, sourceCode, isHidden }) {
  const results = [];

  for (let i = 0; i < testCases.length; i += 1) {
    const tc = testCases[i];
    const execResult = await executeTestCaseWithJudge0({
      language,
      sourceCode,
      stdin: tc.input || '',
      expectedOutput: tc.expectedOutput || '',
    });

    results.push({
      testCaseIndex: i,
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
    });

    if (execResult.status === 'COMPILATION_ERROR') {
      break;
    }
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

export const codingService = {
  async listProblems(query) {
    return codingRepository.listProblems(query);
  },

  async getProblemById(id) {
    const problem = await codingRepository.findPublicProblemById(id);
    if (!problem) {
      throw new AppError('Coding problem not found', 404);
    }
    return problem;
  },

  async generateProblem({ userId, topic, difficulty }) {
    const existing = await codingRepository.listProblems({ page: 1, limit: 20 });
    const existingTitles = (existing.items || []).map((p) => p.title);

    const startedAt = Date.now();
    const aiRes = await generateCodingProblemWithAi({
      topic,
      difficulty,
      existing_titles: existingTitles,
    });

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
      taskType: 'CODE_REVIEW',
      provider: aiRes.metadata.provider,
      model: aiRes.metadata.model,
      promptVersion: aiRes.metadata.prompt_version,
      processingTimeMs: Date.now() - startedAt,
      status: 'SUCCESS',
    });

    return created;
  },

  async runSampleTests({ problemId, language, sourceCode }) {
    const problem = await codingRepository.findPublicProblemById(problemId);
    if (!problem) {
      throw new AppError('Coding problem not found', 404);
    }
    if (!problem.supportedLanguages.includes(language)) {
      throw new AppError(`Language "${language}" is not enabled for this problem`, 400);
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

  async submitSolution({ userId, problemId, interviewId = null, language, sourceCode }) {
    const problem = await codingRepository.findProblemWithAllTestsById(problemId);
    if (!problem) {
      throw new AppError('Coding problem not found', 404);
    }
    if (!problem.supportedLanguages.includes(language)) {
      throw new AppError(`Language "${language}" is not enabled for this problem`, 400);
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

    // Send verified Judge0 results to FastAPI for code review
    const times = combinedResults.map((r) => r.executionTime).filter((t) => typeof t === 'number');
    const memories = combinedResults.map((r) => r.memoryUsed).filter((m) => typeof m === 'number');

    let reviewUnavailable = false;
    const startedAt = Date.now();
    try {
      const aiReview = await reviewCodeWithAi({
        problem_description: problem.description,
        language,
        source_code: sourceCode,
        verified_test_results: {
          execution_status: executionStatus,
          passed_count: passedCount,
          total_count: totalCount,
          failed_cases_summary: combinedResults
            .filter((r) => !r.passed)
            .map((r) => `Test #${r.testCaseIndex + 1}: ${r.status}`),
        },
        execution_metadata: {
          max_execution_time: times.length ? Math.max(...times) : null,
          max_memory_kb: memories.length ? Math.max(...memories) : null,
        },
      });

      submission = await codingRepository.saveSubmissionReview(submission.id, aiReview.review);
      await aiLogRepository.recordInteraction({
        userId,
        interviewId,
        taskType: 'CODE_REVIEW',
        provider: aiReview.metadata.provider,
        model: aiReview.metadata.model,
        promptVersion: aiReview.metadata.prompt_version,
        processingTimeMs: Date.now() - startedAt,
        status: 'SUCCESS',
      });
    } catch {
      reviewUnavailable = true;
    }

    return {
      submission: sanitizeSubmissionResponse(submission),
      reviewUnavailable,
    };
  },

  async getSubmissionById(id, userId) {
    const submission = await codingRepository.findSubmissionByIdForUser(id, userId);
    if (!submission) {
      throw new AppError('Submission not found', 404);
    }
    return sanitizeSubmissionResponse(submission);
  },
};
