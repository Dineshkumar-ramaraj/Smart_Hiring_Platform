const UNSAFE_PATTERNS = [
  /prisma\./i,
  /public\./i,
  /select\s+.+\s+from/i,
  /invalid\s+`?prisma/i,
  /econnrefused/i,
  /syntaxerror/i,
  /sk-[a-z0-9_-]{8,}/i,
  /aiza[a-z0-9_-]{12,}/i,
];

const CODE_MESSAGES = {
  AI_NOT_CONFIGURED:
    'AI service is not configured yet. Please ask the administrator to set a valid LLM API key and try again.',
  AI_UNREACHABLE:
    'AI service is currently unreachable. Please make sure the AI service is running and try again.',
  AI_TIMEOUT:
    'The AI service took too long to respond. Please try again.',
  AI_RATE_LIMITED:
    'The AI service is temporarily rate-limited. Please wait a moment and retry.',
  AI_BAD_RESPONSE:
    'The AI service returned an unexpected response. Please retry.',
  AI_AUTH_MISCONFIGURED:
    'AI authentication is misconfigured on the server. Please check the API key and internal secret settings.',
  JUDGE0_NOT_CONFIGURED:
    'Code execution service is not configured on this server yet.',
  JUDGE0_UNAVAILABLE:
    'Code execution service is temporarily unavailable. Please try again shortly.',
  JUDGE0_AUTH_ERROR:
    'Code execution service authentication failed. Please check Judge0 API credentials.',
  JUDGE0_RATE_LIMITED:
    'Code execution quota has been reached. Please try again later.',
  JUDGE0_TIMEOUT:
    'Code execution timed out. Check for infinite loops or try again.',
  DATABASE_UNAVAILABLE:
    'Service database is temporarily unavailable. Please try again shortly.',
};

function isSafeClientMessage(message) {
  if (!message || typeof message !== 'string') return false;
  return !UNSAFE_PATTERNS.some((pattern) => pattern.test(message));
}

export function getFriendlyErrorMessage(
  error,
  fallback = 'Something went wrong. Please try again.'
) {
  if (!error) return fallback;

  if (error.code === 'ECONNABORTED' || /timeout/i.test(error.message || '')) {
    return 'The request timed out. Please check your connection and try again.';
  }

  const serverCode = error?.response?.data?.code || error?.code;
  if (serverCode && CODE_MESSAGES[serverCode]) {
    return CODE_MESSAGES[serverCode];
  }

  if (error.code === 'ERR_NETWORK' || (error.isAxiosError && !error.response)) {
    return 'Unable to reach the server. Please check that the backend is running and try again.';
  }

  const status = error?.response?.status || error?.status;
  const serverMessage = error?.response?.data?.message;

  if (status === 503) {
    return 'The service is temporarily unavailable. Please try again in a moment.';
  }

  if (status === 504) {
    return 'The request timed out waiting for an upstream service. Please try again.';
  }

  if (status && status >= 500) {
    return fallback;
  }

  if (isSafeClientMessage(serverMessage)) {
    return serverMessage;
  }

  if (!error.response && isSafeClientMessage(error.message)) {
    return error.message;
  }

  return fallback;
}

export function applyServerValidationErrors(error, setError) {
  const fieldErrors = error?.response?.data?.errors;
  if (!Array.isArray(fieldErrors) || !setError) return false;

  let applied = false;
  for (const item of fieldErrors) {
    if (item?.field && item?.message) {
      setError(item.field, { type: 'server', message: item.message });
      applied = true;
    }
  }
  return applied;
}
