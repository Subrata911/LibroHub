import { AppError } from '../utils/AppError.js';

export function validateBody(schema) {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const details = parsed.error.issues.map((i) => ({
        path: i.path.join('.'),
        message: i.message,
      }));
      return next(new AppError(400, details[0]?.message || 'Validation failed', 'VALIDATION_ERROR', details));
    }
    req.body = parsed.data;
    return next();
  };
}
