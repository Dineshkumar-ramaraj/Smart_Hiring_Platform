import http, { AI_REQUEST_TIMEOUT_MS, triggerUnauthorizedHandler } from './http.js';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

function buildStreamHttpError(status, body) {
  const err = new Error(body?.message || 'Unable to connect to interview question stream');
  err.status = status;
  err.code = body?.code || null;
  err.response = { status, data: body || {} };
  return err;
}

export const interviewApi = {
  async create(payload) {
    const response = await http.post('/interviews', payload);
    return response.data;
  },

  async list(params = {}) {
    const response = await http.get('/interviews', { params });
    return response.data;
  },

  async getById(id) {
    const response = await http.get(`/interviews/${id}`);
    return response.data;
  },

  async start(id) {
    const response = await http.post(`/interviews/${id}/start`);
    return response.data;
  },

  async pause(id) {
    const response = await http.post(`/interviews/${id}/pause`);
    return response.data;
  },

  async submitAnswer(id, payload) {
    const response = await http.post(`/interviews/${id}/answers`, payload, {
      timeout: AI_REQUEST_TIMEOUT_MS,
    });
    return response.data;
  },

  async finish(id) {
    const response = await http.post(`/interviews/${id}/finish`, {}, {
      timeout: AI_REQUEST_TIMEOUT_MS,
    });
    return response.data;
  },

  async getReport(id) {
    const response = await http.get(`/interviews/${id}/report`, {
      timeout: AI_REQUEST_TIMEOUT_MS,
    });
    return response.data;
  },

  async retryReport(id) {
    const response = await http.post(`/interviews/${id}/report/retry`, {}, {
      timeout: AI_REQUEST_TIMEOUT_MS,
    });
    return response.data;
  },

  async streamNextQuestion(id, { signal, onToken, onComplete, onError }) {
    const response = await fetch(`${API_BASE_URL}/interviews/${id}/questions/stream`, {
      method: 'GET',
      credentials: 'include',
      headers: {
        Accept: 'text/event-stream',
      },
      signal,
    });

    if (!response.ok || !response.body) {
      let body = null;
      try {
        body = await response.json();
      } catch {
        body = null;
      }
      if (response.status === 401) {
        triggerUnauthorizedHandler();
      }
      throw buildStreamHttpError(response.status, body);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let completed = false;
    let errored = false;

    const processFrame = (frame) => {
      if (errored || !frame.trim()) return;
      const lines = frame.split('\n');
      let eventName = 'message';
      const dataLines = [];
      for (const line of lines) {
        if (line.startsWith('event:')) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          dataLines.push(line.slice(5).trimStart());
        }
      }

      const rawData = dataLines.join('\n').trim();
      if (!rawData) return;

      let parsed;
      try {
        parsed = JSON.parse(rawData);
      } catch {
        errored = true;
        onError?.('Received a malformed update from the interview stream. Please retry.');
        return;
      }

      if (eventName === 'token' && parsed.token) {
        onToken?.(parsed.token);
      } else if (eventName === 'complete') {
        completed = true;
        onComplete?.(parsed);
      } else if (eventName === 'error') {
        errored = true;
        onError?.(parsed.message || 'Question generation failed', parsed);
      }
    };

    while (true) {
      const { value, done } = await reader.read();
      if (done) {
        const tail = decoder.decode();
        if (tail) buffer += tail.replace(/\r\n/g, '\n');
        break;
      }

      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
      const frames = buffer.split('\n\n');
      buffer = frames.pop() || '';

      for (const frame of frames) {
        processFrame(frame);
        if (errored) break;
      }
      if (errored) break;
    }

    if (!errored && buffer.trim()) {
      for (const frame of buffer.split('\n\n')) {
        processFrame(frame);
        if (errored) break;
      }
    }

    if (!completed && !errored && !signal?.aborted) {
      onError?.('The question stream ended unexpectedly. Please retry.');
    }
  },
};
