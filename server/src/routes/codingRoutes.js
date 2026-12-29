import { Router } from 'express';
import { codingController } from '../controllers/codingController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { aiRateLimiter, codeExecRateLimiter } from '../middleware/rateLimitMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import {
  executeCodeSchema,
  generateProblemSchema,
  listProblemsQuerySchema,
  problemIdParamSchema,
  submissionIdParamSchema,
} from '../validators/codingValidator.js';

const router = Router();

router.use(requireAuth);

router.get('/problems', validateRequest(listProblemsQuerySchema), codingController.listProblems);
router.post(
  '/problems/generate',
  aiRateLimiter,
  validateRequest(generateProblemSchema),
  codingController.generateProblem
);
router.get('/problems/:id', validateRequest(problemIdParamSchema), codingController.getProblem);
router.post('/run', codeExecRateLimiter, validateRequest(executeCodeSchema), codingController.runCode);
router.post('/submit', codeExecRateLimiter, validateRequest(executeCodeSchema), codingController.submitCode);
router.get(
  '/submissions/:id',
  validateRequest(submissionIdParamSchema),
  codingController.getSubmission
);
router.post(
  '/submissions/:id/review/retry',
  aiRateLimiter,
  validateRequest(submissionIdParamSchema),
  codingController.retryReview
);

export default router;
