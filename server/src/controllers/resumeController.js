import { resumeService } from '../services/resumeService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const resumeController = {
  async upload(req, res, next) {
    try {
      const resume = await resumeService.uploadResume({
        userId: req.user.id,
        file: req.file,
      });

      return sendSuccess(res, {
        statusCode: 201,
        message: 'Resume uploaded successfully',
        data: { resume },
      });
    } catch (error) {
      return next(error);
    }
  },

  async list(req, res, next) {
    try {
      const result = await resumeService.listResumes(req.user.id, req.query);
      return sendSuccess(res, {
        message: 'Resumes retrieved successfully',
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  },

  async getById(req, res, next) {
    try {
      const resume = await resumeService.getResumeById(req.params.id, req.user.id);
      return sendSuccess(res, {
        message: 'Resume retrieved successfully',
        data: { resume },
      });
    } catch (error) {
      return next(error);
    }
  },

  async downloadPreviewFile(req, res, next) {
    try {
      const { buffer, fileName, mimeType } = await resumeService.getResumeFileBuffer(
        req.params.id,
        req.user.id
      );

      const safeName = fileName.replace(/["\r\n]/g, '');
      res.setHeader('Content-Type', mimeType || 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="${safeName}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      return res.send(buffer);
    } catch (error) {
      return next(error);
    }
  },

  async replace(req, res, next) {
    try {
      const resume = await resumeService.replaceResume({
        id: req.params.id,
        userId: req.user.id,
        file: req.file,
      });
      return sendSuccess(res, {
        message: 'Resume replaced successfully',
        data: { resume },
      });
    } catch (error) {
      return next(error);
    }
  },

  async remove(req, res, next) {
    try {
      await resumeService.deleteResume(req.params.id, req.user.id);
      return sendSuccess(res, {
        message: 'Resume deleted successfully',
      });
    } catch (error) {
      return next(error);
    }
  },

  async analyze(req, res, next) {
    try {
      const resume = await resumeService.analyzeResume({
        id: req.params.id,
        userId: req.user.id,
        targetRole: req.body?.targetRole,
        requestId: req.requestId,
      });

      return sendSuccess(res, {
        message: 'Resume analyzed successfully',
        data: { resume },
      });
    } catch (error) {
      return next(error);
    }
  },
};
