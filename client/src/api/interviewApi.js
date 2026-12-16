import http from './http.js';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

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
    const response = await http.post(`/interviews/${id}/answers`, payload);
    return response.data;
  },

  async finish(id) {
    const response = await http.post(`/interviews/${id}/finish`);
    return response.data;
  },

  async getReport(id) {
    const response = await http.get(`/interviews/${id}/report`);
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
      throw new Error('Unable to connect to interview question stream');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const frames = buffer.split('\n\n');
      buffer = frames.pop() || '';

      for (const frame of frames) {
        const lines = frame.split('\n');
        let eventName = 'message';
        let dataLine = '';
        for (const line of lines) {
          if (line.startsWith('event:')) eventName = line.slice(6).trim();
          else if (line.startsWith('data:')) dataLine += line.slice(5).trim();
        }
        if (!dataLine) continue;

        const parsed = JSON.parse(dataLine);
        if (eventName === 'token' && parsed.token) {
          onToken?.(parsed.token);
        } else if (eventName === 'complete') {
          onComplete?.(parsed);
        } else if (eventName === 'error') {
          onError?.(parsed.message || 'Question generation failed');
        }
      }
    }
  },
};
