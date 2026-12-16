import { getMongoStatus } from '../../config/mongo.js';
import { InterviewContext } from '../../models/mongo/InterviewContext.js';
import { ConversationHistory } from '../../models/mongo/ConversationHistory.js';

/**
 * Non-blocking MongoDB repository for interview context & conversation history snapshots.
 * PostgreSQL remains the source of truth if MongoDB is unavailable.
 */
export const interviewContextRepository = {
  async upsertContextSnapshot({
    userId,
    interviewId,
    contextVersion,
    resumeContext = null,
    conversationContext = {},
    previousQuestionSummary = [],
  }) {
    if (getMongoStatus().status !== 'up') return;
    try {
      await InterviewContext.create({
        userId,
        interviewId,
        contextVersion,
        resumeContext,
        conversationContext,
        previousQuestionSummary,
      });
    } catch (error) {
      console.warn('[MongoDB] Failed to save InterviewContext:', error.message);
    }
  },

  async appendConversationMessages({ userId, interviewId, messages = [], metadata = {} }) {
    if (getMongoStatus().status !== 'up' || messages.length === 0) return;
    try {
      await ConversationHistory.findOneAndUpdate(
        { interviewId },
        {
          $setOnInsert: { userId, interviewId },
          $set: { metadata },
          $push: { messages: { $each: messages } },
        },
        { upsert: true, new: true }
      );
    } catch (error) {
      console.warn('[MongoDB] Failed to append ConversationHistory:', error.message);
    }
  },
};
