import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { authenticate } from '../../middleware/auth.js';
import { authRateLimiter, otpRateLimiter } from '../../middleware/rateLimiters.js';
import { validateBody } from '../../middleware/validate.js';
import {
  authenticateWithGoogle,
  clearAuthCookies,
  issueAuthCookies,
  loginUser,
  registerCustomer,
  requestPasswordReset,
  resetPasswordWithOtp,
  revokeRefreshToken,
  rotateRefreshToken,
  sendEmailLoginOtp,
  verifyEmailLoginOtp,
} from './auth.service.js';

const router = Router();

const passwordPolicy = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Password must contain an uppercase letter')
  .regex(/[a-z]/, 'Password must contain a lowercase letter')
  .regex(/[0-9]/, 'Password must contain a number');

const registerSchema = z
  .object({
    fullName: z.string().min(2).max(120),
    email: z.string().email(),
    phone: z.string().min(8).max(20),
    password: passwordPolicy,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const loginSchema = z.object({
  identifier: z.string().min(3),
  password: z.string().min(1),
});

const loginOtpSendSchema = z.object({
  email: z.string().email('Enter a valid Gmail / email address'),
});

const loginOtpVerifySchema = z.object({
  email: z.string().email('Enter a valid Gmail / email address'),
  otp: z.string().regex(/^\d{6}$/, 'OTP must be 6 digits'),
});

const forgotSchema = z.object({
  identifier: z.string().min(3),
});

const resetSchema = z
  .object({
    identifier: z.string().min(3),
    otp: z.string().regex(/^\d{6}$/, 'OTP must be 6 digits'),
    newPassword: passwordPolicy,
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

router.get('/providers', (_req, res) => {
  res.json({
    success: true,
    smtpConfigured: Boolean(env.smtp.host && env.smtp.user && env.smtp.pass),
    devOtpConsole: env.otp.devConsole,
    googleEnabled: Boolean(env.google.clientId),
    googleClientId: env.google.clientId || null,
  });
});

router.post('/google', authRateLimiter, validateBody(z.object({ credential: z.string().min(20) })), async (req, res, next) => {
  try {
    const user = await authenticateWithGoogle({ credential: req.body.credential });
    await issueAuthCookies(res, user);
    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
});

router.post('/register', authRateLimiter, validateBody(registerSchema), async (req, res, next) => {
  try {
    const result = await registerCustomer(req.body);
    res.status(201).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

router.post('/login', authRateLimiter, validateBody(loginSchema), async (req, res, next) => {
  try {
    const user = await loginUser(req.body);
    await issueAuthCookies(res, user);
    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
});

router.post('/login-otp/send', otpRateLimiter, validateBody(loginOtpSendSchema), async (req, res, next) => {
  try {
    const result = await sendEmailLoginOtp(req.body);
    res.json({
      success: true,
      message:
        result.deliveryMode === 'dev_console'
          ? 'Dev mode active: Login OTP logged to the backend server terminal.'
          : 'Login OTP sent to your Gmail address.',
      ...result,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login-otp/verify', authRateLimiter, validateBody(loginOtpVerifySchema), async (req, res, next) => {
  try {
    const user = await verifyEmailLoginOtp(req.body);
    await issueAuthCookies(res, user);
    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
});

router.post('/refresh', async (req, res, next) => {
  try {
    const user = await rotateRefreshToken(req.cookies?.refreshToken);
    await issueAuthCookies(res, user);
    res.json({ success: true });
  } catch (err) {
    clearAuthCookies(res);
    next(err);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    await revokeRefreshToken(req.cookies?.refreshToken);
    clearAuthCookies(res);
    res.json({ success: true, message: 'Logged out' });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticate, (req, res) => {
  res.json({ success: true, user: req.user });
});

router.post('/forgot-password', otpRateLimiter, validateBody(forgotSchema), async (req, res, next) => {
  try {
    await requestPasswordReset(req.body);
    res.json({ success: true, message: 'If the account exists, a Gmail reset OTP has been dispatched.' });
  } catch (err) {
    next(err);
  }
});

router.post('/reset-password', authRateLimiter, validateBody(resetSchema), async (req, res, next) => {
  try {
    await resetPasswordWithOtp(req.body);
    res.json({ success: true, message: 'Password reset successful' });
  } catch (err) {
    next(err);
  }
});

export default router;
