import { interviewService } from '../services/interviewService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const interviewController = {
  async create(req, res, next) {
    try {
      const interview = await interviewService.createInterview({
        userId: req.user.id,
        payload: req.body,
      });
      return sendSuccess(res, {
        statusCode: 201,
        message: 'Interview configured successfully',
        data: { interview },
      });
    } catch (error) {
      return next(error);
    }
  },

  async list(req, res, next) {
    try {
      const result = await interviewService.listInterviews(req.user.id, req.query);
      return sendSuccess(res, {
        message: 'Interviews retrieved successfully',
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  },

  async getById(req, res, next) {
    try {
      const interview = await interviewService.getInterviewById(req.params.id, req.user.id);
      return sendSuccess(res, {
        message: 'Interview retrieved successfully',
        data: { interview },
      });
    } catch (error) {
      return next(error);
    }
  },

  async start(req, res, next) {
    try {
      const interview = await interviewService.startInterview(req.params.id, req.user.id);
      return sendSuccess(res, {
        message: 'Interview session started',
        data: { interview },
      });
    } catch (error) {
      return next(error);
    }
  },

  async pause(req, res, next) {
    try {
      const interview = await interviewService.pauseInterview(req.params.id, req.user.id);
      return sendSuccess(res, {
        message: 'Interview progress saved',
        data: { interview },
      });
    } catch (error) {
      return next(error);
    }
  },

  async streamQuestion(req, res) {
    const abortController = new AbortController();
    let streamClosed = false;

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (res.flushHeaders) res.flushHeaders();

    req.on('close', () => {
      if (!streamClosed) {
        abortController.abort();
      }
    });

    const writeEvent = (event, payload) => {
      if (!res.writableEnded) {
        res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
      }
    };

    try {
      const result = await interviewService.streamNextQuestion({
        id: req.params.id,
        userId: req.user.id,
        signal: abortController.signal,
        onToken: (token) => writeEvent('token', { token }),
      });

      streamClosed = true;
      writeEvent('complete', result);
      res.end();
    } catch (error) {
      streamClosed = true;
      if (!abortController.signal.aborted) {
        writeEvent('error', {
          message:
            error.statusCode && error.statusCode < 500
              ? error.message
              : 'Unable to generate the next question right now.',
        });
      }
      if (!res.writableEnded) res.end();
    }
  },

  async submitAnswer(req, res, next) {
    try {
      const result = await interviewService.submitAnswer({
        id: req.params.id,
        userId: req.user.id,
        ...req.body,
      });
      return sendSuccess(res, {
        statusCode: result.idempotent ? 200 : 201,
        message: result.idempotent
          ? 'Answer already submitted'
          : 'Answer evaluated successfully',
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  },

  async finish(req, res, next) {
    try {
      const interview = await interviewService.finishInterview(req.params.id, req.user.id);
      return sendSuccess(res, {
        message: 'Interview completed successfully',
        data: { interview },
      });
    } catch (error) {
      return next(error);
    }
  },

  async getReport(req, res, next) {
    try {
      const reportData = await interviewService.getInterviewReport(req.params.id, req.user.id);
      return sendSuccess(res, {
        message: 'Interview report retrieved successfully',
        data: reportData,
      });
    } catch (error) {
      return next(error);
    }
  },
};
