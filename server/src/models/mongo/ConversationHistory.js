import mongoose from 'mongoose';

const messageSubSchema = new mongoose.Schema(
  {
    role: { type: String, required: true, enum: ['ai', 'user', 'system'] },
    content: { type: String, required: true },
    questionOrder: { type: Number, default: null },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const conversationHistorySchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    interviewId: { type: String, required: true, unique: true },
    messages: { type: [messageSubSchema], default: [] },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  {
    timestamps: true,
    collection: 'conversation_histories',
  }
);

export const ConversationHistory =
  mongoose.models.ConversationHistory ||
  mongoose.model('ConversationHistory', conversationHistorySchema);
