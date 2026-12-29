import mongoose from 'mongoose';

const aiInteractionSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    interviewId: { type: String, default: null, index: true },
    taskType: {
      type: String,
      required: true,
      enum: ['RESUME_PARSE', 'QUESTION_GEN', 'ANSWER_EVAL', 'CODE_REVIEW', 'REPORT_GEN', 'PROBLEM_GEN'],
    },
    provider: { type: String, required: true },
    model: { type: String, required: true },
    promptVersion: { type: String, required: true },
    tokenUsage: {
      promptTokens: { type: Number, default: 0 },
      completionTokens: { type: Number, default: 0 },
      totalTokens: { type: Number, default: 0 },
    },
    processingTimeMs: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      required: true,
      enum: ['SUCCESS', 'FAILED', 'RETRY_EXHAUSTED'],
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'ai_interactions',
  }
);

// Retention policy: 90 days
aiInteractionSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 });

export const AIInteraction =
  mongoose.models.AIInteraction || mongoose.model('AIInteraction', aiInteractionSchema);
