import { Router } from 'express';
import { resumeController } from '../controllers/resumeController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { aiRateLimiter } from '../middleware/rateLimitMiddleware.js';
import { uploadSingleResumePdf } from '../middleware/uploadMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import {
  analyzeResumeSchema,
  listResumesQuerySchema,
  resumeIdParamSchema,
} from '../validators/resumeValidator.js';

const router = Router();

router.use(requireAuth);

router.post('/', uploadSingleResumePdf, resumeController.upload);
router.get('/', validateRequest(listResumesQuerySchema), resumeController.list);
router.get('/:id', validateRequest(resumeIdParamSchema), resumeController.getById);
router.get('/:id/file', validateRequest(resumeIdParamSchema), resumeController.downloadPreviewFile);
router.put(
  '/:id',
  validateRequest(resumeIdParamSchema),
  uploadSingleResumePdf,
  resumeController.replace
);
router.delete('/:id', validateRequest(resumeIdParamSchema), resumeController.remove);
router.post(
  '/:id/analyze',
  aiRateLimiter,
  validateRequest(analyzeResumeSchema),
  resumeController.analyze
);

export default router;
