import { interviewRepository } from '../repositories/postgres/interviewRepository.js';
import { reportRepository } from '../repositories/postgres/reportRepository.js';
import { resumeRepository } from '../repositories/postgres/resumeRepository.js';
import { interviewContextRepository } from '../repositories/mongo/interviewContextRepository.js';
import { aiLogRepository } from '../repositories/mongo/aiLogRepository.js';
import {
  evaluateAnswerWithAi,
  generateReportWithAi,
  streamInterviewQuestionWithAi,
} from '../integrations/ai/aiClient.js';
import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';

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

function buildResumeContextSummary(resume) {
  if (!resume) return null;
  if (resume.analysis) {
    return JSON.stringify({
      skills: resume.analysis.technical_skills?.slice(0, 15) || [],
      languages: resume.analysis.programming_languages || [],
      frameworks: resume.analysis.frameworks || [],
      summary: resume.analysis.summary || '',
    });
  }
  return resume.extractedText ? resume.extractedText.slice(0, 2000) : null;
}

function adaptDifficulty(baseDifficulty, questions) {
  const scores = questions
    .map((q) => q.answer?.evaluation?.overallScore)
    .filter((s) => typeof s === 'number');
  if (scores.length < 2) return baseDifficulty;

  const recentAvg = scores.slice(-2).reduce((sum, s) => sum + s, 0) / 2;
  if (recentAvg >= 85 && baseDifficulty === 'BEGINNER') return 'INTERMEDIATE';
  if (recentAvg >= 88 && baseDifficulty === 'INTERMEDIATE') return 'ADVANCED';
  if (recentAvg < 45 && baseDifficulty === 'ADVANCED') return 'INTERMEDIATE';
  return baseDifficulty;
}

function sanitizeInterviewDetail(interview) {
  if (!interview) return null;
  if (interview.resume) {
    const { extractedText: _ignoredText, ...safeResume } = interview.resume;
    return { ...interview, resume: safeResume };
  }
  return interview;
}

async function generateAndPersistReport(interview, userId, computedOverallScore, requestId = null) {
  const questions = (interview.questions || []).map((q) => ({
    id: q.id,
    order: q.order,
    question: q.question,
    category: q.category,
    difficulty: q.difficulty,
  }));
  const answers = (interview.questions || []).map((q) => ({
    questionId: q.id,
    order: q.order,
    answerText: q.answer?.answerText || '',
    answerMode: q.answer?.answerMode || 'TEXT',
  }));
  const evaluations = (interview.questions || []).map((q) => ({
    questionId: q.id,
    order: q.order,
    ...(q.answer?.evaluation || {}),
  }));
  const codingResults = (interview.codingSubmissions || []).map((sub) => ({
    language: sub.language,
    executionStatus: sub.executionStatus,
    passedCount: sub.passedCount,
    totalCount: sub.totalCount,
  }));

  const startedAt = Date.now();
  try {
    const aiRes = await generateReportWithAi(
      {
        interview_metadata: {
          title: interview.title,
          jobRole: interview.jobRole,
          interviewType: interview.interviewType,
          difficulty: interview.difficulty,
          totalQuestions: interview.totalQuestions,
        },
        questions,
        answers,
        evaluations,
        coding_results: codingResults,
      },
      { requestId }
    );

    const reportData = aiRes.report;
    const saved = await reportRepository.upsertReport({
      userId,
      interviewId: interview.id,
      overallScore: computedOverallScore ?? reportData.overall_score,
      categoryScores: reportData.category_scores,
      strengths: reportData.strengths,
      weaknesses: reportData.weaknesses,
      missingConcepts: reportData.missing_concepts,
      recommendations: reportData.recommendations,
      recommendedTopics: reportData.recommended_topics,
      learningRoadmap: reportData.learning_roadmap,
      summary: reportData.summary,
    });

    await aiLogRepository.recordInteraction({
      userId,
      interviewId: interview.id,
      taskType: 'REPORT_GEN',
      provider: aiRes.metadata.provider,
      model: aiRes.metadata.model,
      promptVersion: aiRes.metadata.prompt_version,
      tokenUsage: mapTokenUsage(aiRes.metadata),
      processingTimeMs: Date.now() - startedAt,
      status: 'SUCCESS',
    });

    return saved;
  } catch (error) {
    const processingTimeMs = Date.now() - startedAt;
    await Promise.allSettled([
      aiLogRepository.recordInteraction({
        userId,
        interviewId: interview.id,
        taskType: 'REPORT_GEN',
        provider: 'unknown',
        model: 'unknown',
        promptVersion: 'report-gen-v1.0',
        processingTimeMs,
        status: error?.code === 'AI_TIMEOUT' ? 'RETRY_EXHAUSTED' : 'FAILED',
      }),
      aiLogRepository.recordGenerationLog({
        taskType: 'REPORT_GEN',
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

export const interviewService = {
  async createInterview({ userId, payload }) {
    let validResumeId = null;
    if (payload.useResume && payload.resumeId) {
      const resume = await resumeRepository.findByIdForUser(payload.resumeId, userId);
      if (!resume) {
        throw new AppError('Selected resume not found', 404, [], { code: 'NOT_FOUND', retryable: false });
      }
      validResumeId = resume.id;
    }

    return interviewRepository.create({
      userId,
      resumeId: validResumeId,
      title: payload.title,
      jobRole: payload.jobRole,
      interviewType: payload.interviewType,
      experienceLevel: payload.experienceLevel,
      difficulty: payload.difficulty,
      technologies: payload.technologies,
      duration: payload.duration,
      totalQuestions: payload.totalQuestions,
      interviewMode: payload.interviewMode,
      useResume: Boolean(payload.useResume && validResumeId),
      status: 'DRAFT',
    });
  },

  async listInterviews(userId, query) {
    return interviewRepository.listByUser(userId, query);
  },

  async getInterviewById(id, userId) {
    const interview = await interviewRepository.findByIdForUser(id, userId);
    if (!interview) {
      throw new AppError('Interview not found', 404, [], { code: 'NOT_FOUND', retryable: false });
    }
    return sanitizeInterviewDetail(interview);
  },

  async startInterview(id, userId) {
    const interview = await interviewRepository.findByIdForUser(id, userId);
    if (!interview) {
      throw new AppError('Interview not found', 404, [], { code: 'NOT_FOUND', retryable: false });
    }
    if (interview.status === 'COMPLETED') {
      throw new AppError('Completed interviews cannot be restarted', 400, [], { retryable: false });
    }

    const updated =
      interview.status === 'IN_PROGRESS'
        ? interview
        : await interviewRepository.markStarted(id);

    await interviewContextRepository.upsertContextSnapshot({
      userId,
      interviewId: id,
      contextVersion: 1,
      resumeContext: interview.useResume ? buildResumeContextSummary(interview.resume) : null,
      conversationContext: {
        jobRole: interview.jobRole,
        interviewType: interview.interviewType,
        difficulty: interview.difficulty,
      },
      previousQuestionSummary: interview.questions.map((q) => q.question),
    });

    return sanitizeInterviewDetail({ ...interview, status: updated.status, startedAt: updated.startedAt });
  },

  async pauseInterview(id, userId) {
    const interview = await interviewRepository.findByIdForUser(id, userId);
    if (!interview) {
      throw new AppError('Interview not found', 404, [], { code: 'NOT_FOUND', retryable: false });
    }
    if (interview.status === 'COMPLETED') {
      throw new AppError('Completed interviews cannot be paused', 400, [], { retryable: false });
    }
    return interviewRepository.markInterrupted(id);
  },

  async streamNextQuestion({ id, userId, signal, onToken, requestId = null }) {
    const interview = await interviewRepository.findByIdForUser(id, userId);
    if (!interview) {
      throw new AppError('Interview not found', 404, [], { code: 'NOT_FOUND', retryable: false });
    }
    if (interview.status === 'COMPLETED') {
      throw new AppError('Interview is already completed', 400, [], { retryable: false });
    }
    if (interview.status === 'DRAFT' || interview.status === 'INTERRUPTED') {
      await interviewRepository.markStarted(id);
    }

    // Resume interrupted / refreshed session without generating duplicate questions
    const pendingQuestion = interview.questions.find((q) => !q.answer);
    if (pendingQuestion) {
      for (const word of pendingQuestion.question.split(' ')) {
        if (onToken) onToken(`${word} `);
      }
      return { question: pendingQuestion, resumed: true };
    }

    if (interview.questions.length >= interview.totalQuestions) {
      throw new AppError('All configured questions have already been generated', 400, [], {
        retryable: false,
      });
    }

    const nextOrder = interview.questions.length + 1;
    const effectiveDifficulty = adaptDifficulty(interview.difficulty, interview.questions);
    const previousQuestions = interview.questions.map((q) => q.question);
    const previousAnswers = interview.questions
      .filter((q) => q.answer)
      .map((q) => ({
        question: q.question,
        answer: q.answer.answerText,
        score: q.answer.evaluation?.overallScore ?? null,
      }));

    const startedAt = Date.now();
    let aiResult;
    try {
      aiResult = await streamInterviewQuestionWithAi(
        {
          job_role: interview.jobRole,
          interview_type: interview.interviewType,
          difficulty: effectiveDifficulty,
          resume_context: interview.useResume
            ? buildResumeContextSummary(interview.resume)
            : null,
          previous_questions: previousQuestions,
          previous_answers: previousAnswers,
          current_question_number: nextOrder,
          total_questions: interview.totalQuestions,
          technologies: interview.technologies,
        },
        { signal, onToken, requestId }
      );
    } catch (error) {
      const processingTimeMs = Date.now() - startedAt;
      if (error?.statusCode !== 499) {
        logAiWorkflowFailure('streamNextQuestion', error);
        await Promise.allSettled([
          aiLogRepository.recordInteraction({
            userId,
            interviewId: id,
            taskType: 'QUESTION_GEN',
            provider: 'unknown',
            model: 'unknown',
            promptVersion: 'interview-question-v1.0',
            processingTimeMs,
            status: error?.code === 'AI_TIMEOUT' ? 'RETRY_EXHAUSTED' : 'FAILED',
          }),
          aiLogRepository.recordGenerationLog({
            taskType: 'QUESTION_GEN',
            processingTimeMs,
            errorMetadata: {
              code: error?.code || 'AI_UNAVAILABLE',
              message: error?.message,
              statusCode: error?.statusCode || 502,
              requestId,
            },
          }),
        ]);
      }
      throw error;
    }

    let savedQuestion;
    try {
      savedQuestion = await interviewRepository.createQuestionAndAdvanceOrder(id, {
        question: aiResult.question_data.question,
        category: aiResult.question_data.category,
        difficulty: aiResult.question_data.difficulty,
        questionType: aiResult.question_data.question_type,
        expectedConcepts: aiResult.question_data.expected_concepts,
        order: nextOrder,
        isFollowUp: aiResult.question_data.is_follow_up,
      });
    } catch (err) {
      // Handle concurrent /questions/stream requests colliding on (interviewId, order)
      if (err?.code === 'P2002') {
        const refreshed = await interviewRepository.findByIdForUser(id, userId);
        const existingPending = refreshed?.questions?.find((q) => q.order === nextOrder || !q.answer);
        if (existingPending) {
          return { question: existingPending, resumed: true };
        }
      }
      throw err;
    }

    const processingTimeMs = Date.now() - startedAt;
    await Promise.all([
      aiLogRepository.recordInteraction({
        userId,
        interviewId: id,
        taskType: 'QUESTION_GEN',
        provider: aiResult.metadata.provider,
        model: aiResult.metadata.model,
        promptVersion: aiResult.metadata.prompt_version,
        tokenUsage: mapTokenUsage(aiResult.metadata),
        processingTimeMs,
        status: 'SUCCESS',
      }),
      interviewContextRepository.upsertContextSnapshot({
        userId,
        interviewId: id,
        contextVersion: nextOrder + 1,
        conversationContext: {
          currentOrder: nextOrder,
          effectiveDifficulty,
        },
        previousQuestionSummary: [...previousQuestions, savedQuestion.question],
      }),
      interviewContextRepository.appendConversationMessages({
        userId,
        interviewId: id,
        messages: [
          {
            role: 'ai',
            content: savedQuestion.question,
            questionOrder: nextOrder,
            timestamp: new Date(),
          },
        ],
      }),
    ]);

    return { question: savedQuestion, metadata: aiResult.metadata, resumed: false };
  },

  async submitAnswer({ id, userId, questionId, answerText, answerMode, requestId = null }) {
    const interview = await interviewRepository.findByIdForUser(id, userId);
    if (!interview) {
      throw new AppError('Interview not found', 404, [], { code: 'NOT_FOUND', retryable: false });
    }
    if (interview.status === 'COMPLETED') {
      throw new AppError('Cannot submit answers to a completed interview', 400, [], {
        retryable: false,
      });
    }

    const question = await interviewRepository.findQuestionForInterview(questionId, id);
    if (!question) {
      throw new AppError('Question not found in this interview', 404, [], {
        code: 'NOT_FOUND',
        retryable: false,
      });
    }

    // Only return idempotent immediately if BOTH answer AND evaluation already exist.
    // If answer exists without evaluation (prior AI outage), retry AI evaluation cleanly!
    if (question.answer && question.answer.evaluation) {
      return {
        answer: question.answer,
        evaluation: question.answer.evaluation,
        idempotent: true,
        answeredCount: interview.questions.filter((q) => q.answer).length,
        totalQuestions: interview.totalQuestions,
      };
    }

    let answer = question.answer || null;
    if (!answer) {
      const saved = await interviewRepository.saveAnswer({
        questionId,
        interviewId: id,
        userId,
        answerText,
        answerMode,
      });
      answer = saved.answer;

      if (saved.alreadyExisted && answer.evaluation) {
        return {
          answer,
          evaluation: answer.evaluation,
          idempotent: true,
          answeredCount: interview.questions.filter((q) => q.answer).length,
          totalQuestions: interview.totalQuestions,
        };
      }
    }

    const evalAnswerText = answer.answerText || answerText;
    const startedAt = Date.now();
    let aiEval;
    try {
      aiEval = await evaluateAnswerWithAi(
        {
          question: question.question,
          expected_concepts: question.expectedConcepts || [],
          user_answer: evalAnswerText,
          job_role: interview.jobRole,
          interview_type: interview.interviewType,
          difficulty: question.difficulty,
        },
        { requestId }
      );
    } catch (error) {
      const processingTimeMs = Date.now() - startedAt;
      logAiWorkflowFailure('submitAnswer.evaluate', error);
      await Promise.allSettled([
        aiLogRepository.recordInteraction({
          userId,
          interviewId: id,
          taskType: 'ANSWER_EVAL',
          provider: 'unknown',
          model: 'unknown',
          promptVersion: 'answer-eval-v1.0',
          processingTimeMs,
          status: error?.code === 'AI_TIMEOUT' ? 'RETRY_EXHAUSTED' : 'FAILED',
        }),
        aiLogRepository.recordGenerationLog({
          taskType: 'ANSWER_EVAL',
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

    const processingTimeMs = Date.now() - startedAt;
    const evaluation = await interviewRepository.saveEvaluation(answer.id, aiEval.evaluation);

    await Promise.all([
      aiLogRepository.recordInteraction({
        userId,
        interviewId: id,
        taskType: 'ANSWER_EVAL',
        provider: aiEval.metadata.provider,
        model: aiEval.metadata.model,
        promptVersion: aiEval.metadata.prompt_version,
        tokenUsage: mapTokenUsage(aiEval.metadata),
        processingTimeMs,
        status: 'SUCCESS',
      }),
      interviewContextRepository.appendConversationMessages({
        userId,
        interviewId: id,
        messages: [
          {
            role: 'user',
            content: evalAnswerText,
            questionOrder: question.order,
            timestamp: new Date(),
          },
        ],
      }),
    ]);

    const answeredCount = interview.questions.filter((q) => q.answer || q.id === questionId).length;
    return {
      answer,
      evaluation,
      idempotent: false,
      answeredCount,
      totalQuestions: interview.totalQuestions,
    };
  },

  async finishInterview(id, userId, requestId = null) {
    const interview = await interviewRepository.findByIdForUser(id, userId);
    if (!interview) {
      throw new AppError('Interview not found', 404, [], { code: 'NOT_FOUND', retryable: false });
    }

    if (interview.status === 'COMPLETED') {
      const existingReport =
        interview.report || (await reportRepository.findByInterviewIdForUser(id, userId));
      return {
        ...sanitizeInterviewDetail(interview),
        report: existingReport || null,
        reportPending: !existingReport,
      };
    }

    const scores = interview.questions
      .map((q) => q.answer?.evaluation?.overallScore)
      .filter((s) => typeof s === 'number');

    const overallScore =
      scores.length > 0
        ? Number((scores.reduce((sum, s) => sum + s, 0) / scores.length).toFixed(1))
        : 0;

    const completed = await interviewRepository.finishInterview(id, userId, overallScore);
    let report = interview.report || null;
    let reportPending = false;

    if (!report) {
      try {
        report = await generateAndPersistReport(interview, userId, overallScore, requestId);
      } catch (error) {
        logAiWorkflowFailure('finishInterview.report', error);
        reportPending = true;
      }
    }

    return {
      ...completed,
      report,
      reportPending,
    };
  },

  async getInterviewReport(id, userId, requestId = null) {
    const interview = await interviewRepository.findByIdForUser(id, userId);
    if (!interview) {
      throw new AppError('Interview not found', 404, [], { code: 'NOT_FOUND', retryable: false });
    }

    if (interview.status !== 'COMPLETED') {
      throw new AppError('Complete the interview before viewing its performance report', 400, [], {
        retryable: false,
      });
    }

    // Avoid unnecessary LLM regeneration when report is already persisted in PostgreSQL
    let report = await reportRepository.findByInterviewIdForUser(id, userId);
    if (!report) {
      report = await generateAndPersistReport(
        interview,
        userId,
        interview.overallScore ?? 0,
        requestId
      );
    }

    return {
      interview: sanitizeInterviewDetail(interview),
      report,
    };
  },

  async retryReport(id, userId, requestId = null) {
    const interview = await interviewRepository.findByIdForUser(id, userId);
    if (!interview) {
      throw new AppError('Interview not found', 404, [], { code: 'NOT_FOUND', retryable: false });
    }
    if (interview.status !== 'COMPLETED') {
      throw new AppError('Complete the interview before generating its report', 400, [], {
        retryable: false,
      });
    }

    const existing = await reportRepository.findByInterviewIdForUser(id, userId);
    if (existing) {
      return {
        interview: sanitizeInterviewDetail(interview),
        report: existing,
      };
    }

    const report = await generateAndPersistReport(
      interview,
      userId,
      interview.overallScore ?? 0,
      requestId
    );
    return {
      interview: sanitizeInterviewDetail(interview),
      report,
    };
  },
};
