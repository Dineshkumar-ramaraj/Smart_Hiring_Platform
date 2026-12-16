import axios from 'axios';
import { env } from '../../config/env.js';

export const aiHttpClient = axios.create({
  baseURL: env.AI_SERVICE_URL,
  timeout: env.AI_REQUEST_TIMEOUT_MS,
  headers: {
    'Content-Type': 'application/json',
    'X-Internal-Secret': env.AI_INTERNAL_SECRET,
  },
});

export async function checkAiServiceHealth() {
  try {
    const response = await aiHttpClient.get('/health', { timeout: 3000 });
    return {
      status: 'up',
      provider: response.data?.provider || 'unknown',
      model: response.data?.model || 'unknown',
    };
  } catch (error) {
    return {
      status: 'down',
      message: error.message,
    };
  }
}
