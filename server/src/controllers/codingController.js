import { codingService } from '../services/codingService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const codingController = {
  async listProblems(req, res, next) {
    try {
      const result = await codingService.listProblems(req.query);
      return sendSuccess(res, {
        message: 'Coding problems retrieved successfully',
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  },

  async getProblem(req, res, next) {
    try {
      const problem = await codingService.getProblemById(req.params.id);
      return sendSuccess(res, {
        message: 'Coding problem retrieved successfully',
        data: { problem },
      });
    } catch (error) {
      return next(error);
    }
  },

  async generateProblem(req, res, next) {
    try {
      const problem = await codingService.generateProblem({
        userId: req.user.id,
        requestId: req.requestId,
        ...req.body,
      });
      return sendSuccess(res, {
        statusCode: 201,
        message: 'AI coding problem generated',
        data: { problem },
      });
    } catch (error) {
      return next(error);
    }
  },

  async runCode(req, res, next) {
    try {
      const execution = await codingService.runSampleTests(req.body);
      return sendSuccess(res, {
        message: 'Sample tests executed',
        data: execution,
      });
    } catch (error) {
      return next(error);
    }
  },

  async submitCode(req, res, next) {
    try {
      const result = await codingService.submitSolution({
        userId: req.user.id,
        requestId: req.requestId,
        ...req.body,
      });
      return sendSuccess(res, {
        statusCode: 201,
        message: 'Solution submitted and evaluated',
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  },

  async getSubmission(req, res, next) {
    try {
      const submission = await codingService.getSubmissionById(req.params.id, req.user.id);
      return sendSuccess(res, {
        message: 'Submission retrieved successfully',
        data: { submission },
      });
    } catch (error) {
      return next(error);
    }
  },

  async retryReview(req, res, next) {
    try {
      const result = await codingService.retryReview(
        req.params.id,
        req.user.id,
        req.requestId
      );
      return sendSuccess(res, {
        message: 'AI code review generated successfully',
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  },
};
