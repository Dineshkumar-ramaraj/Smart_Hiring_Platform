import { authService } from '../services/authService.js';
import { env } from '../config/env.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { AUTH_COOKIE_NAME, getAuthCookieOptions } from '../utils/jwt.js';

export const authController = {
  async register(req, res, next) {
    try {
      const { user, token } = await authService.register({
        ...req.body,
        userAgent: req.get('user-agent'),
        ipAddress: req.ip,
      });

      res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());

      return sendSuccess(res, {
        statusCode: 201,
        message: 'Account created successfully',
        data: { user },
      });
    } catch (error) {
      return next(error);
    }
  },

  async login(req, res, next) {
    try {
      const { user, token } = await authService.login({
        ...req.body,
        userAgent: req.get('user-agent'),
        ipAddress: req.ip,
      });

      res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());

      return sendSuccess(res, {
        message: 'Logged in successfully',
        data: { user },
      });
    } catch (error) {
      return next(error);
    }
  },

  async logout(req, res, next) {
    try {
      await authService.logout(req.session?.tokenId);
      res.clearCookie(AUTH_COOKIE_NAME, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
      });

      return sendSuccess(res, {
        message: 'Logged out successfully',
      });
    } catch (error) {
      return next(error);
    }
  },

  async me(req, res, next) {
    try {
      const user = await authService.getCurrentUser(req.user.id);
      return sendSuccess(res, {
        message: 'Authenticated user retrieved',
        data: { user },
      });
    } catch (error) {
      return next(error);
    }
  },
};
