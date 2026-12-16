import http from './http.js';

export const analyticsApi = {
  async getOverview() {
    const response = await http.get('/analytics/overview');
    return response.data;
  },

  async getPerformance() {
    const response = await http.get('/analytics/performance');
    return response.data;
  },

  async getSkills() {
    const response = await http.get('/analytics/skills');
    return response.data;
  },
};
