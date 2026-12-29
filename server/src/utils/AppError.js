export class AppError extends Error {
  constructor(message, statusCode = 500, errors = [], options = {}) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.errors = errors;
    this.code = options.code || null;
    this.retryable = typeof options.retryable === 'boolean' ? options.retryable : statusCode >= 500 && statusCode !== 501;
    this.causeDetail = options.causeDetail || null;
    this.isOperational = true;
  }
}
