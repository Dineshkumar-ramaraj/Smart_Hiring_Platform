import { Router } from 'express';
import { codingController } from '../controllers/codingController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import {
  executeCodeSchema,
  listProblemsQuerySchema,
  problemIdParamSchema,
  submissionIdParamSchema,
} from '../validators/codingValidator.js';

const router = Router();

router.use(requireAuth);

router.get('/problems', validateRequest(listProblemsQuerySchema), codingController.listProblems);
router.get('/problems/:id', validateRequest(problemIdParamSchema), codingController.getProblem);
router.post('/run', validateRequest(executeCodeSchema), codingController.runCode);
router.post('/submit', validateRequest(executeCodeSchema), codingController.submitCode);
router.get(
  '/submissions/:id',
  validateRequest(submissionIdParamSchema),
  codingController.getSubmission
);

export default router;
