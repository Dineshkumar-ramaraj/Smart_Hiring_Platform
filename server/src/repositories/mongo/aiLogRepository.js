import { getMongoStatus } from '../../config/mongo.js';
import { AIInteraction } from '../../models/mongo/AIInteraction.js';
import { AIGenerationLog } from '../../models/mongo/AIGenerationLog.js';

/**
 * Non-blocking telemetry logger for MongoDB.
 * Failures never interrupt PostgreSQL-backed core user workflows.
 */
export const aiLogRepository = {
  async recordInteraction({
    userId,
    interviewId = null,
    taskType,
    provider,
    model,
    promptVersion,
    processingTimeMs,
    status,
    tokenUsage = {},
  }) {
    if (getMongoStatus().status !== 'up') return;
    try {
      await AIInteraction.create({
        userId,
        interviewId,
        taskType,
        provider,
        model,
        promptVersion,
        tokenUsage,
        processingTimeMs,
        status,
      });
    } catch (error) {
      console.warn('[MongoDB] Failed to write AIInteraction:', error.message);
    }
  },

  async recordGenerationLog({
    taskType,
    provider = 'unknown',
    model = 'unknown',
    requestMetadata = {},
    responseMetadata = {},
    retryCount = 0,
    processingTimeMs = 0,
    errorMetadata = null,
  }) {
    if (getMongoStatus().status !== 'up') return;
    try {
      await AIGenerationLog.create({
        taskType,
        provider,
        model,
        requestMetadata,
        responseMetadata,
        retryCount,
        processingTimeMs,
        errorMetadata,
      });
    } catch (error) {
      console.warn('[MongoDB] Failed to write AIGenerationLog:', error.message);
    }
  },
};
