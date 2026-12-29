import http, { AI_REQUEST_TIMEOUT_MS } from './http.js';

export const resumeApi = {
  async upload(file) {
    const formData = new FormData();
    formData.append('file', file);
    const response = await http.post('/resumes', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  async replace(id, file) {
    const formData = new FormData();
    formData.append('file', file);
    const response = await http.put(`/resumes/${id}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  async list(page = 1, limit = 10) {
    const response = await http.get('/resumes', { params: { page, limit } });
    return response.data;
  },

  async getById(id) {
    const response = await http.get(`/resumes/${id}`);
    return response.data;
  },

  async remove(id) {
    const response = await http.delete(`/resumes/${id}`);
    return response.data;
  },

  async analyze(id, targetRole = '') {
    const response = await http.post(
      `/resumes/${id}/analyze`,
      { targetRole: targetRole || null },
      { timeout: AI_REQUEST_TIMEOUT_MS }
    );
    return response.data;
  },

  getFileUrl(id) {
    const base = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';
    return `${base}/resumes/${id}/file`;
  },
};
