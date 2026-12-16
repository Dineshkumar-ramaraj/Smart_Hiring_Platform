import http from './http.js';

export const profileApi = {
  async getProfile() {
    const response = await http.get('/profile');
    return response.data;
  },

  async updateProfile(payload) {
    const response = await http.patch('/profile', payload);
    return response.data;
  },

  async changePassword(payload) {
    const response = await http.patch('/profile/password', payload);
    return response.data;
  },

  async revokeSession(sessionId) {
    const response = await http.delete(`/profile/sessions/${sessionId}`);
    return response.data;
  },

  async deleteAccount() {
    const response = await http.delete('/profile');
    return response.data;
  },
};
