import crypto from 'node:crypto';

export function requestIdMiddleware(req, res, next) {
  const incoming = typeof req.headers['x-request-id'] === 'string'
    ? req.headers['x-request-id'].trim()
    : '';
  const requestId = incoming ? incoming.slice(0, 64) : crypto.randomUUID();
  req.requestId = requestId;
  res.setHeader('X-Request-ID', requestId);
  next();
}
