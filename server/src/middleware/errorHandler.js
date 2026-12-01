import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    code: 'NOT_FOUND',
    message: `Route ${req.method} ${req.originalUrl} not found`,
  });
}

export function errorHandler(err, req, res, _next) {
  const statusCode = err.statusCode || 500;
  const code = err.code || (statusCode === 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR');

  if (statusCode >= 500) {
    logger.error(err.message || 'Unhandled server error', {
      code,
      path: req.originalUrl,
      method: req.method,
      stack: env.nodeEnv !== 'production' ? err.stack : undefined,
    });
  }

  res.status(statusCode).json({
    success: false,
    code,
    message: statusCode >= 500 && env.nodeEnv === 'production' ? 'Internal server error' : err.message,
    ...(err.details ? { details: err.details } : {}),
  });
}
