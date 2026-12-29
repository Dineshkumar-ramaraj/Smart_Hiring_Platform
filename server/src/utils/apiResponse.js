export function sendSuccess(res, { statusCode = 200, message = 'Operation successful', data = {} } = {}) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
}

export function sendError(
  res,
  {
    statusCode = 500,
    message = 'Internal server error',
    errors = [],
    code = null,
    retryable = undefined,
    requestId = null,
  } = {}
) {
  const payload = {
    success: false,
    message,
    errors,
  };
  if (code) payload.code = code;
  if (typeof retryable === 'boolean') payload.retryable = retryable;
  if (requestId) payload.requestId = requestId;
  return res.status(statusCode).json(payload);
}
