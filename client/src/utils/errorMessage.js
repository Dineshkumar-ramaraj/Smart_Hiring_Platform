const UNSAFE_PATTERNS = [
  /prisma\./i,
  /public\./i,
  /select\s+.+\s+from/i,
  /invalid\s+`?prisma/i,
  /econnrefused/i,
  /syntaxerror/i,
];

function isSafeClientMessage(message) {
  if (!message || typeof message !== 'string') return false;
  return !UNSAFE_PATTERNS.some((pattern) => pattern.test(message));
}

export function getFriendlyErrorMessage(
  error,
  fallback = 'Something went wrong. Please try again.'
) {
  const status = error?.response?.status;
  const serverMessage = error?.response?.data?.message;

  if (status && status >= 500) {
    return fallback;
  }

  if (isSafeClientMessage(serverMessage)) {
    return serverMessage;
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
