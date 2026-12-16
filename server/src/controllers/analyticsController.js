import { analyticsService } from '../services/analyticsService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const analyticsController = {
  async getOverview(req, res, next) {
    try {
      const overview = await analyticsService.getOverview(req.user.id);
      return sendSuccess(res, {
        message: 'Analytics overview retrieved',
        data: overview,
      });
    } catch (error) {
      return next(error);
    }
  },

  async getPerformance(req, res, next) {
    try {
      const performance = await analyticsService.getPerformance(req.user.id);
      return sendSuccess(res, {
        message: 'Performance analytics retrieved',
        data: performance,
      });
    } catch (error) {
      return next(error);
    }
  },

  async getSkills(req, res, next) {
    try {
      const skills = await analyticsService.getSkills(req.user.id);
      return sendSuccess(res, {
        message: 'Skill analytics retrieved',
        data: skills,
      });
    } catch (error) {
      return next(error);
    }
  },
};
