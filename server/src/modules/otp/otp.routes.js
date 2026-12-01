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
  channel: z.enum(['email', 'whatsapp']),
  purpose: z.enum(['register', 'reset_password']).default('register'),
});

const verifySchema = z.object({
  identifier: z.string().min(3),
  channel: z.enum(['email', 'whatsapp']),
  otp: z.string().regex(/^\d{6}$/, 'OTP must be 6 digits'),
  purpose: z.enum(['register', 'reset_password']).default('register'),
});

router.post('/send', otpRateLimiter, validateBody(sendSchema), async (req, res, next) => {
  try {
    const user = await findUserByIdentifier(req.body.identifier);
    if (!user) {
      throw new AppError(404, 'Account not found for the supplied email or phone', 'USER_NOT_FOUND');
    }
    const result = await issueAndSendOtp({
      user,
      channel: req.body.channel,
      purpose: req.body.purpose,
    });
    res.json({
      success: true,
      message:
        result.deliveryMode === 'dev_console'
          ? 'Dev mode active: OTP logged to the backend server terminal (configure SMTP/WhatsApp in .env for real delivery).'
          : 'OTP dispatched',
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
      channel: req.body.channel,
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

    res.json({ success: true, message: 'OTP verified successfully' });
  } catch (err) {
    next(err);
  }
});

export default router;
