import { profileService } from '../services/profileService.js';
import { env } from '../config/env.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { AUTH_COOKIE_NAME } from '../utils/jwt.js';

export const profileController = {
  async getProfile(req, res, next) {
    try {
      const profile = await profileService.getProfile(req.user.id, req.session?.tokenId);
      return sendSuccess(res, {
        message: 'Profile retrieved successfully',
        data: profile,
      });
    } catch (error) {
      return next(error);
    }
  },

  async updateProfile(req, res, next) {
    try {
      const user = await profileService.updateProfile(req.user.id, req.body);
      return sendSuccess(res, {
        message: 'Profile updated successfully',
        data: { user },
      });
    } catch (error) {
      return next(error);
    }
  },

  async changePassword(req, res, next) {
    try {
      await profileService.changePassword(
        req.user.id,
        {
          currentPassword: req.body.currentPassword,
          newPassword: req.body.newPassword,
        },
        req.session?.tokenId
      );

      return sendSuccess(res, {
        message: 'Password updated successfully',
      });
    } catch (error) {
      return next(error);
    }
  },

  async revokeSession(req, res, next) {
    try {
      await profileService.revokeSession(req.user.id, req.params.sessionId);
      return sendSuccess(res, {
        message: 'Session revoked successfully',
      });
    } catch (error) {
      return next(error);
    }
  },

  async deleteAccount(req, res, next) {
    try {
      await profileService.deleteAccount(req.user.id);
      res.clearCookie(AUTH_COOKIE_NAME, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
      });
      return sendSuccess(res, {
        message: 'Account deleted successfully',
      });
    } catch (error) {
      return next(error);
    }
  },
};
