import { resumeRepository } from '../repositories/postgres/resumeRepository.js';
import { aiLogRepository } from '../repositories/mongo/aiLogRepository.js';
import { storageService } from './storageService.js';
import { extractPdfText } from '../utils/pdfExtractor.js';
import { parseResumeWithAi } from '../integrations/ai/aiClient.js';
import { AppError } from '../utils/AppError.js';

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
      throw new AppError('Resume not found', 404);
    }
    return sanitizeResumeRecord(resume);
  },

  async getResumeFileBuffer(id, userId) {
    const resume = await resumeRepository.findByIdForUser(id, userId);
    if (!resume) {
      throw new AppError('Resume not found', 404);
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
      throw new AppError('Resume not found', 404);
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
      throw new AppError('Resume not found', 404);
    }

    await resumeRepository.deleteById(id);
    await storageService.remove(existing.storageKey);
  },

  async analyzeResume({ id, userId, targetRole }) {
    const resume = await resumeRepository.findByIdForUser(id, userId);
    if (!resume) {
      throw new AppError('Resume not found', 404);
    }

    if (!resume.extractedText) {
      throw new AppError('Resume has no extracted text to analyze', 400);
    }

    await resumeRepository.updateStatusAndAnalysis(id, { status: 'PROCESSING' });
    const startedAt = Date.now();

    try {
      const aiResponse = await parseResumeWithAi({
        extractedText: resume.extractedText,
        targetRole,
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
      await aiLogRepository.recordGenerationLog({
        taskType: 'RESUME_PARSE',
        processingTimeMs,
        errorMetadata: {
          message: error.message,
          statusCode: error.statusCode || 500,
        },
      });
      throw error;
    }
  },
};
