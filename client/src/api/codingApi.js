import http, { AI_REQUEST_TIMEOUT_MS } from './http.js';

export const codingApi = {
  async listProblems(params = {}) {
    const response = await http.get('/code/problems', { params });
    return response.data;
  },

  async getProblem(id) {
    const response = await http.get(`/code/problems/${id}`);
    return response.data;
  },

  async generateProblem(payload) {
    const response = await http.post('/code/problems/generate', payload, {
      timeout: AI_REQUEST_TIMEOUT_MS,
    });
    return response.data;
  },

  async runCode(payload) {
    const response = await http.post('/code/run', payload, {
      timeout: AI_REQUEST_TIMEOUT_MS,
    });
    return response.data;
  },

  async submitCode(payload) {
    const response = await http.post('/code/submit', payload, {
      timeout: AI_REQUEST_TIMEOUT_MS,
    });
    return response.data;
  },

  async retryReview(submissionId) {
    const response = await http.post(
      `/code/submissions/${submissionId}/review/retry`,
      {},
      { timeout: AI_REQUEST_TIMEOUT_MS }
    );
    return response.data;
  },

  async getSubmission(id) {
    const response = await http.get(`/code/submissions/${id}`);
    return response.data;
  },
};
