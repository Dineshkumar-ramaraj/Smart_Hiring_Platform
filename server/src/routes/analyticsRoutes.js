import { Router } from 'express';
import { analyticsController } from '../controllers/analyticsController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth);

router.get('/overview', analyticsController.getOverview);
router.get('/performance', analyticsController.getPerformance);
router.get('/skills', analyticsController.getSkills);

export default router;
