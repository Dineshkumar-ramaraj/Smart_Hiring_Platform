import { Router } from 'express';
import { interviewController } from '../controllers/interviewController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { aiRateLimiter } from '../middleware/rateLimitMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import {
  createInterviewSchema,
  interviewIdParamSchema,
  listInterviewsQuerySchema,
  submitAnswerSchema,
} from '../validators/interviewValidator.js';

const router = Router();

router.use(requireAuth);

router.post('/', validateRequest(createInterviewSchema), interviewController.create);
router.get('/', validateRequest(listInterviewsQuerySchema), interviewController.list);
router.get('/:id', validateRequest(interviewIdParamSchema), interviewController.getById);
router.post('/:id/start', validateRequest(interviewIdParamSchema), interviewController.start);
router.post('/:id/pause', validateRequest(interviewIdParamSchema), interviewController.pause);
router.get(
  '/:id/questions/stream',
  aiRateLimiter,
  validateRequest(interviewIdParamSchema),
  interviewController.streamQuestion
);
router.post(
  '/:id/answers',
  aiRateLimiter,
  validateRequest(submitAnswerSchema),
  interviewController.submitAnswer
);
router.post(
  '/:id/finish',
  aiRateLimiter,
  validateRequest(interviewIdParamSchema),
  interviewController.finish
);
router.get('/:id/report', validateRequest(interviewIdParamSchema), interviewController.getReport);
router.post(
  '/:id/report/retry',
  aiRateLimiter,
  validateRequest(interviewIdParamSchema),
  interviewController.retryReport
);

export default router;
