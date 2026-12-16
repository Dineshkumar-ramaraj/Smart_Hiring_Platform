import mongoose from 'mongoose';

const interviewContextSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    interviewId: { type: String, required: true, index: true },
    contextVersion: { type: Number, required: true, default: 1 },
    resumeContext: { type: mongoose.Schema.Types.Mixed, default: null },
    conversationContext: { type: mongoose.Schema.Types.Mixed, default: {} },
    previousQuestionSummary: { type: [String], default: [] },
  },
  {
    timestamps: true,
    collection: 'interview_contexts',
  }
);

interviewContextSchema.index({ interviewId: 1, contextVersion: -1 });
// Retention policy: 180 days from last update
interviewContextSchema.index({ updatedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 180 });

export const InterviewContext =
  mongoose.models.InterviewContext ||
  mongoose.model('InterviewContext', interviewContextSchema);
