import { checkPostgresHealth } from '../config/postgres.js';
import { getMongoStatus } from '../config/mongo.js';
import { checkAiServiceHealth } from '../integrations/ai/aiClient.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function getHealth(req, res, next) {
  try {
    const [postgres, aiService] = await Promise.all([
      checkPostgresHealth(),
      checkAiServiceHealth(),
    ]);
    const mongo = getMongoStatus();

    const overallStatus = postgres.status === 'up' ? 'ok' : 'degraded';

    return sendSuccess(res, {
      message: 'Service health check',
      data: {
        service: 'ai-mock-practice-server',
        status: overallStatus,
        timestamp: new Date().toISOString(),
        databases: {
          postgres,
          mongo,
        },
        aiService,
      },
    });
  } catch (error) {
    return next(error);
  }
}
