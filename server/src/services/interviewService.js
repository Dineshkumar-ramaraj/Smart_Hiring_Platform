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

function buildFallbackReport(interview, overallScore) {
  const evaluations = (interview.questions || [])
    .map((q) => q.answer?.evaluation)
    .filter(Boolean);

  const strengths = Array.from(
    new Set(evaluations.flatMap((ev) => ev.strengths || []))
  ).slice(0, 6);
  const weaknesses = Array.from(
    new Set(evaluations.flatMap((ev) => ev.weaknesses || []))
  ).slice(0, 6);
  const missingConcepts = Array.from(
    new Set(evaluations.flatMap((ev) => ev.missingConcepts || []))
  ).slice(0, 8);

  return {
    overallScore,
    categoryScores: {
      technical: overallScore,
      communication: overallScore,
      problem_solving: overallScore,
      coding: 0,
    },
    strengths,
    weaknesses,
    missingConcepts,
    recommendations: missingConcepts.slice(0, 4).map((concept) => ({
      title: `Review ${concept}`,
      description: `Practice explaining ${concept} with concrete examples.`,
      priority: 'MEDIUM',
    })),
    recommendedTopics: missingConcepts.slice(0, 5),
    learningRoadmap: [],
    summary: `Interview completed with an overall score of ${overallScore}%.`,
  };
}

async function generateAndPersistReport(interview, userId, computedOverallScore) {
  const questions = (interview.questions || []).map((q) => ({
    order: q.order,
    question: q.question,
    category: q.category,
    difficulty: q.difficulty,
  }));
  const answers = (interview.questions || []).map((q) => ({
    answerText: q.answer?.answerText || '',
    answerMode: q.answer?.answerMode || 'TEXT',
  }));
  const evaluations = (interview.questions || []).map((q) => q.answer?.evaluation || {});
  const codingResults = (interview.codingSubmissions || []).map((sub) => ({
    language: sub.language,
    executionStatus: sub.executionStatus,
    passedCount: sub.passedCount,
    totalCount: sub.totalCount,
  }));

  const startedAt = Date.now();
  try {
    const aiRes = await generateReportWithAi({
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
    });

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
      processingTimeMs: Date.now() - startedAt,
      status: 'SUCCESS',
    });

    return saved;
  } catch {
    const fallback = buildFallbackReport(interview, computedOverallScore);
    return reportRepository.upsertReport({
      userId,
      interviewId: interview.id,
      ...fallback,
    });
  }
}

export const interviewService = {
  async createInterview({ userId, payload }) {
    let validResumeId = null;
    if (payload.useResume && payload.resumeId) {
      const resume = await resumeRepository.findByIdForUser(payload.resumeId, userId);
      if (!resume) {
        throw new AppError('Selected resume not found', 404);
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
      throw new AppError('Interview not found', 404);
    }
    return sanitizeInterviewDetail(interview);
  },

  async startInterview(id, userId) {
    const interview = await interviewRepository.findByIdForUser(id, userId);
    if (!interview) {
      throw new AppError('Interview not found', 404);
    }
    if (interview.status === 'COMPLETED') {
      throw new AppError('Completed interviews cannot be restarted', 400);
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
      throw new AppError('Interview not found', 404);
    }
    if (interview.status === 'COMPLETED') {
      throw new AppError('Completed interviews cannot be paused', 400);
    }
    return interviewRepository.markInterrupted(id);
  },

  async streamNextQuestion({ id, userId, signal, onToken }) {
    const interview = await interviewRepository.findByIdForUser(id, userId);
    if (!interview) {
      throw new AppError('Interview not found', 404);
    }
    if (interview.status === 'COMPLETED') {
      throw new AppError('Interview is already completed', 400);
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
      throw new AppError('All configured questions have already been generated', 400);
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
    const aiResult = await streamInterviewQuestionWithAi(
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
      { signal, onToken }
    );

    const savedQuestion = await interviewRepository.createQuestionAndAdvanceOrder(id, {
      question: aiResult.question_data.question,
      category: aiResult.question_data.category,
      difficulty: aiResult.question_data.difficulty,
      questionType: aiResult.question_data.question_type,
      expectedConcepts: aiResult.question_data.expected_concepts,
      order: nextOrder,
      isFollowUp: aiResult.question_data.is_follow_up,
    });

    const processingTimeMs = Date.now() - startedAt;
    await Promise.all([
      aiLogRepository.recordInteraction({
        userId,
        interviewId: id,
        taskType: 'QUESTION_GEN',
        provider: aiResult.metadata.provider,
        model: aiResult.metadata.model,
        promptVersion: aiResult.metadata.prompt_version,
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

  async submitAnswer({ id, userId, questionId, answerText, answerMode }) {
    const interview = await interviewRepository.findByIdForUser(id, userId);
    if (!interview) {
      throw new AppError('Interview not found', 404);
    }
    if (interview.status === 'COMPLETED') {
      throw new AppError('Cannot submit answers to a completed interview', 400);
    }

    const question = await interviewRepository.findQuestionForInterview(questionId, id);
    if (!question) {
      throw new AppError('Question not found in this interview', 404);
    }

    // Idempotent duplicate check before touching AI service
    if (question.answer) {
      return {
        answer: question.answer,
        evaluation: question.answer.evaluation || null,
        idempotent: true,
        answeredCount: interview.questions.filter((q) => q.answer).length,
        totalQuestions: interview.totalQuestions,
      };
    }

    const { answer, alreadyExisted } = await interviewRepository.saveAnswer({
      questionId,
      interviewId: id,
      userId,
      answerText,
      answerMode,
    });

    if (alreadyExisted && answer.evaluation) {
      return {
        answer,
        evaluation: answer.evaluation,
        idempotent: true,
        answeredCount: interview.questions.filter((q) => q.answer).length,
        totalQuestions: interview.totalQuestions,
      };
    }

    const startedAt = Date.now();
    const aiEval = await evaluateAnswerWithAi({
      question: question.question,
      expected_concepts: question.expectedConcepts || [],
      user_answer: answerText,
      job_role: interview.jobRole,
      interview_type: interview.interviewType,
      difficulty: question.difficulty,
    });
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
        processingTimeMs,
        status: 'SUCCESS',
      }),
      interviewContextRepository.appendConversationMessages({
        userId,
        interviewId: id,
        messages: [
          {
            role: 'user',
            content: answerText,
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

  async finishInterview(id, userId) {
    const interview = await interviewRepository.findByIdForUser(id, userId);
    if (!interview) {
      throw new AppError('Interview not found', 404);
    }

    if (interview.status === 'COMPLETED') {
      const existingReport =
        interview.report || (await reportRepository.findByInterviewIdForUser(id, userId));
      return {
        ...sanitizeInterviewDetail(interview),
        report: existingReport || null,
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
    const report =
      interview.report || (await generateAndPersistReport(interview, userId, overallScore));

    return {
      ...completed,
      report,
    };
  },

  async getInterviewReport(id, userId) {
    const interview = await interviewRepository.findByIdForUser(id, userId);
    if (!interview) {
      throw new AppError('Interview not found', 404);
    }

    if (interview.status !== 'COMPLETED') {
      throw new AppError('Complete the interview before viewing its performance report', 400);
    }

    // Avoid unnecessary LLM regeneration when report is already persisted in PostgreSQL
    let report = await reportRepository.findByInterviewIdForUser(id, userId);
    if (!report) {
      report = await generateAndPersistReport(interview, userId, interview.overallScore ?? 0);
    }

    return {
      interview: sanitizeInterviewDetail(interview),
      report,
    };
  },
};
