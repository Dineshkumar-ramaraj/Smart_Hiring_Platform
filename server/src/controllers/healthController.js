import { checkPostgresHealth } from '../config/postgres.js';
import { getMongoStatus } from '../config/mongo.js';
import { checkAiServiceHealth } from '../integrations/ai/aiClient.js';
import { isJudge0Configured } from '../integrations/judge0/judge0Client.js';
import { sendSuccess } from '../utils/apiResponse.js';

/**
 * Readiness health endpoint reporting PostgreSQL, MongoDB, FastAPI AI service,
 * LLM configuration status, and Judge0 configuration status.
 */
export async function getHealth(req, res, next) {
  try {
    const [postgres, aiService] = await Promise.all([
      checkPostgresHealth(),
      checkAiServiceHealth(),
    ]);
    const mongo = getMongoStatus();
    const judge0Configured = isJudge0Configured();

    const overallStatus =
      postgres.status === 'up' &&
      aiService.status === 'up' &&
      aiService.llmConfigured === true
        ? 'ok'
        : 'degraded';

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
        judge0Configured,
      },
    });
  } catch (error) {
    return next(error);
  }
}
