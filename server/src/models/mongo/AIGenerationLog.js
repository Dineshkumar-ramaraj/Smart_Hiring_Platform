import mongoose from 'mongoose';

const aiGenerationLogSchema = new mongoose.Schema(
  {
    taskType: { type: String, required: true, index: true },
    provider: { type: String, required: true },
    model: { type: String, required: true },
    requestMetadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    responseMetadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    retryCount: { type: Number, default: 0, min: 0 },
    processingTimeMs: { type: Number, default: 0, min: 0 },
    errorMetadata: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'ai_generation_logs',
  }
);

// Retention policy: 30 days
aiGenerationLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });

export const AIGenerationLog =
  mongoose.models.AIGenerationLog ||
  mongoose.model('AIGenerationLog', aiGenerationLogSchema);
