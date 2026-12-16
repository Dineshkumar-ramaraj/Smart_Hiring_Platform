function sanitizeObject(value) {
  if (Array.isArray(value)) {
    return value.map(sanitizeObject);
  }

  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const clean = {};
    for (const [key, nestedVal] of Object.entries(value)) {
      if (key.startsWith('$') || key.includes('.')) {
        continue;
      }
      clean[key] = sanitizeObject(nestedVal);
    }
    return clean;
  }

  return value;
}

/**
 * Strips MongoDB operator keys ($gt, $ne, etc.) and dotted keys from body and query
 * to prevent NoSQL operator injection.
 */
export function sanitizeRequestInputs(req, _res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeObject(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    const sanitizedQuery = sanitizeObject(req.query);
    for (const key of Object.keys(req.query)) {
      if (!(key in sanitizedQuery)) {
        delete req.query[key];
      } else {
        req.query[key] = sanitizedQuery[key];
      }
    }
  }
  next();
}
