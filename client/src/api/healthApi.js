import http from './http.js';

export async function fetchHealthStatus() {
  const response = await http.get('/health');
  return response.data;
}
