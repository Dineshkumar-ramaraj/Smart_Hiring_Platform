import { resumeRepository } from '../repositories/postgres/resumeRepository.js';
import { aiLogRepository } from '../repositories/mongo/aiLogRepository.js';
import { storageService } from './storageService.js';
import { extractPdfText } from '../utils/pdfExtractor.js';
import { parseResumeWithAi } from '../integrations/ai/aiClient.js';
import { AppError } from '../utils/AppError.js';

const STUCK_PROCESSING_THRESHOLD_MS = 5 * 60 * 1000;

function mapTokenUsage(meta) {
  const usage = meta?.token_usage;
  if (!usage) return {};
  return {
    promptTokens: usage.prompt_tokens || 0,
    completionTokens: usage.completion_tokens || 0,
    totalTokens: usage.total_tokens || 0,
  };
}

function sanitizeResumeRecord(record) {
  if (!record) return null;
  const { storageKey: _hiddenKey, ...safeRecord } = record;
  return safeRecord;
}

export const resumeService = {
  async uploadResume({ userId, file }) {
    const extractedText = await extractPdfText(file.buffer);
    const storageKey = await storageService.save({
      buffer: file.buffer,
      extension: '.pdf',
    });

    try {
      const resume = await resumeRepository.create({
        userId,
        originalFileName: file.originalname,
        storageKey,
        mimeType: file.mimetype,
        fileSize: file.size,
        extractedText,
      });
      return sanitizeResumeRecord(resume);
    } catch (error) {
      await storageService.remove(storageKey);
      throw error;
    }
  },

  async listResumes(userId, pagination) {
    return resumeRepository.listByUser(userId, pagination);
  },

  async getResumeById(id, userId) {
    const resume = await resumeRepository.findByIdForUser(id, userId);
    if (!resume) {
      throw new AppError('Resume not found', 404, [], { code: 'NOT_FOUND', retryable: false });
    }
    return sanitizeResumeRecord(resume);
  },

  async getResumeFileBuffer(id, userId) {
    const resume = await resumeRepository.findByIdForUser(id, userId);
    if (!resume) {
      throw new AppError('Resume not found', 404, [], { code: 'NOT_FOUND', retryable: false });
    }
    const buffer = await storageService.read(resume.storageKey);
    return {
      buffer,
      fileName: resume.originalFileName,
      mimeType: resume.mimeType,
    };
  },

  async replaceResume({ id, userId, file }) {
    const existing = await resumeRepository.findByIdForUser(id, userId);
    if (!existing) {
      throw new AppError('Resume not found', 404, [], { code: 'NOT_FOUND', retryable: false });
    }

    const extractedText = await extractPdfText(file.buffer);
    const newStorageKey = await storageService.save({
      buffer: file.buffer,
      extension: '.pdf',
    });

    try {
      const updated = await resumeRepository.replaceFile(id, {
        originalFileName: file.originalname,
        storageKey: newStorageKey,
        mimeType: file.mimetype,
        fileSize: file.size,
        extractedText,
      });
      await storageService.remove(existing.storageKey);
      return sanitizeResumeRecord(updated);
    } catch (error) {
      await storageService.remove(newStorageKey);
      throw error;
    }
  },

  async deleteResume(id, userId) {
    const existing = await resumeRepository.findByIdForUser(id, userId);
    if (!existing) {
      throw new AppError('Resume not found', 404, [], { code: 'NOT_FOUND', retryable: false });
    }

    await resumeRepository.deleteById(id);
    await storageService.remove(existing.storageKey);
  },

  async analyzeResume({ id, userId, targetRole, requestId = null }) {
    const resume = await resumeRepository.findByIdForUser(id, userId);
    if (!resume) {
      throw new AppError('Resume not found', 404, [], { code: 'NOT_FOUND', retryable: false });
    }

    if (!resume.extractedText) {
      throw new AppError('Resume has no extracted text to analyze', 400, [], { retryable: false });
    }

    if (resume.status === 'PROCESSING' && resume.updatedAt) {
      const ageMs = Date.now() - new Date(resume.updatedAt).getTime();
      if (ageMs < STUCK_PROCESSING_THRESHOLD_MS) {
        throw new AppError('Resume analysis is already in progress. Please wait a moment.', 409, [], {
          code: 'RESUME_PROCESSING',
          retryable: true,
        });
      }
    }

    await resumeRepository.updateStatusAndAnalysis(id, { status: 'PROCESSING' });
    const startedAt = Date.now();

    try {
      const aiResponse = await parseResumeWithAi({
        extractedText: resume.extractedText,
        targetRole,
        requestId,
      });
      const processingTimeMs = Date.now() - startedAt;

      const updated = await resumeRepository.updateStatusAndAnalysis(id, {
        status: 'ANALYZED',
        analysis: aiResponse.analysis,
      });

      await Promise.all([
        aiLogRepository.recordInteraction({
          userId,
          taskType: 'RESUME_PARSE',
          provider: aiResponse.metadata.provider,
          model: aiResponse.metadata.model,
          promptVersion: aiResponse.metadata.prompt_version,
          tokenUsage: mapTokenUsage(aiResponse.metadata),
          processingTimeMs,
          status: 'SUCCESS',
        }),
        aiLogRepository.recordGenerationLog({
          taskType: 'RESUME_PARSE',
          provider: aiResponse.metadata.provider,
          model: aiResponse.metadata.model,
          requestMetadata: { targetRole: targetRole || null, textLength: resume.extractedText.length },
          responseMetadata: { skillCount: aiResponse.analysis.technical_skills.length },
          processingTimeMs,
        }),
      ]);

      return sanitizeResumeRecord(updated);
    } catch (error) {
      const processingTimeMs = Date.now() - startedAt;
      await resumeRepository.updateStatusAndAnalysis(id, { status: 'FAILED' });
      await Promise.allSettled([
        aiLogRepository.recordInteraction({
          userId,
          taskType: 'RESUME_PARSE',
          provider: 'unknown',
          model: 'unknown',
          promptVersion: 'resume-parse-v1.0',
          processingTimeMs,
          status: error?.code === 'AI_TIMEOUT' ? 'RETRY_EXHAUSTED' : 'FAILED',
        }),
        aiLogRepository.recordGenerationLog({
          taskType: 'RESUME_PARSE',
          processingTimeMs,
          errorMetadata: {
            code: error?.code || 'AI_UNAVAILABLE',
            message: error.message,
            statusCode: error.statusCode || 500,
            requestId,
          },
        }),
      ]);
      throw error;
    }
  },
};
