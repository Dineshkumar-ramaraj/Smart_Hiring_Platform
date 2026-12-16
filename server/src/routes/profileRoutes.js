import { Router } from 'express';
import { profileController } from '../controllers/profileController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import {
  changePasswordSchema,
  sessionIdParamSchema,
  updateProfileSchema,
} from '../validators/profileValidator.js';

const router = Router();

router.use(requireAuth);

router.get('/', profileController.getProfile);
router.patch('/', validateRequest(updateProfileSchema), profileController.updateProfile);
router.patch('/password', validateRequest(changePasswordSchema), profileController.changePassword);
router.delete(
  '/sessions/:sessionId',
  validateRequest(sessionIdParamSchema),
  profileController.revokeSession
);
router.delete('/', profileController.deleteAccount);

export default router;
