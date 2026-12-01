import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Defense-in-depth CSRF check for cookie-authenticated mutating requests.
 * Rejects browser requests whose Origin/Referer does not match CLIENT_URL.
 */
export function csrfOriginCheck(req, _res, next) {
  if (!MUTATING_METHODS.has(req.method)) return next();

  // Only enforce origin matching when browser Origin header is present
  const origin = req.headers.origin;
  if (!origin) return next();

  const allowedOrigins = new Set([env.clientUrl, `http://localhost:${env.port}`, `http://127.0.0.1:${env.port}`]);
  if (!allowedOrigins.has(origin)) {
    return next(new AppError(403, 'Cross-origin mutating request blocked', 'CSRF_ORIGIN_MISMATCH'));
  }
  return next();
}
