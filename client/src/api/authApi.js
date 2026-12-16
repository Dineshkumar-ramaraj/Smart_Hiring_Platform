import http from './http.js';

export const authApi = {
  async register(payload) {
    const response = await http.post('/auth/register', payload);
    return response.data;
  },

  async login(payload) {
    const response = await http.post('/auth/login', payload);
    return response.data;
  },

  async logout() {
    const response = await http.post('/auth/logout');
    return response.data;
  },

  async getMe() {
    const response = await http.get('/auth/me');
    return response.data;
  },
};
