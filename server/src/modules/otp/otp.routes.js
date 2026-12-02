import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../../middleware/validate.js';
import { otpRateLimiter } from '../../middleware/rateLimiters.js';
import { AppError } from '../../utils/AppError.js';
import { getPool } from '../../config/db.js';
import { findUserByIdentifier, issueAndSendOtp, verifyUserOtp } from './otp.service.js';
import { issueAuthCookies } from '../auth/auth.service.js';

const router = Router();

const sendSchema = z.object({
  identifier: z.string().min(3),
  purpose: z.enum(['register', 'login', 'reset_password']).default('register'),
});

const verifySchema = z.object({
  identifier: z.string().min(3),
  otp: z.string().regex(/^\d{6}$/, 'OTP must be 6 digits'),
  purpose: z.enum(['register', 'login', 'reset_password']).default('register'),
});

router.post('/send', otpRateLimiter, validateBody(sendSchema), async (req, res, next) => {
  try {
    const user = await findUserByIdentifier(req.body.identifier);
    if (!user) {
      throw new AppError(404, 'Account not found for the supplied Gmail address', 'USER_NOT_FOUND');
    }
    const result = await issueAndSendOtp({
      user,
      purpose: req.body.purpose,
    });
    res.json({
      success: true,
      message:
        result.deliveryMode === 'dev_console'
          ? 'Dev mode active: Gmail OTP logged to the backend server terminal (configure SMTP_USER & SMTP_PASS in .env for real Gmail delivery).'
          : 'OTP sent to your Gmail address',
      ...result,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/verify', otpRateLimiter, validateBody(verifySchema), async (req, res, next) => {
  try {
    const user = await findUserByIdentifier(req.body.identifier);
    if (!user) {
      throw new AppError(404, 'Account not found', 'USER_NOT_FOUND');
    }

    await verifyUserOtp({
      userId: user.id,
      purpose: req.body.purpose,
      otp: req.body.otp,
    });

    if (req.body.purpose === 'register') {
      const pool = getPool();
      await pool.execute(
        'UPDATE users SET is_verified = TRUE, status = "active" WHERE id = ?',
        [user.id]
      );
      await issueAuthCookies(res, { id: user.id, role: user.role });
    }

    res.json({ success: true, message: 'Gmail OTP verified successfully' });
  } catch (err) {
    next(err);
  }
});

export default router;
