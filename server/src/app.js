import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { AppError } from './utils/AppError.js';
import { requestIdMiddleware } from './middleware/requestIdMiddleware.js';
import { globalRateLimiter } from './middleware/rateLimitMiddleware.js';
import { sanitizeRequestInputs } from './middleware/sanitizeMiddleware.js';
import { csrfProtection } from './middleware/csrfMiddleware.js';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js';
import apiRoutes from './routes/index.js';

export function createApp() {
  const app = express();

  app.use(requestIdMiddleware);
  app.use(helmet());

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || origin === env.CLIENT_URL) {
          return callback(null, true);
        }
        return callback(
          new AppError('Origin not allowed by CORS policy', 403, [], {
            code: 'CORS_FORBIDDEN',
            retryable: false,
          })
        );
      },
      credentials: true,
    })
  );

  app.use(globalRateLimiter);
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser(env.COOKIE_SECRET));
  app.use(sanitizeRequestInputs);
  app.use(csrfProtection);

  app.use('/api', apiRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
