import nodemailer from 'nodemailer';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { logger } from '../../utils/logger.js';

export async function dispatchEmailOtp({ to, otp, fullName, purpose = 'register' }) {
  if (!env.smtp.host || !env.smtp.user || !env.smtp.pass) {
    if (env.otp.devConsole) {
      logger.devOnly(`GMAIL OTP (${purpose}) for ${to}: ${otp}`);
      return { delivered: true, provider: 'dev_console', deliveryMode: 'dev_console' };
    }
    throw new AppError(
      503,
      'Gmail OTP service is not configured. Set SMTP_USER and SMTP_PASS (free 16-char Google App Password) in .env.',
      'EMAIL_PROVIDER_UNCONFIGURED'
    );
  }

  const transportConfig =
    env.smtp.host === 'smtp.gmail.com'
      ? {
          service: 'gmail',
          auth: { user: env.smtp.user, pass: env.smtp.pass },
        }
      : {
          host: env.smtp.host,
          port: env.smtp.port,
          secure: env.smtp.secure,
          auth: { user: env.smtp.user, pass: env.smtp.pass },
        };

  const transporter = nodemailer.createTransport(transportConfig);

  const fromAddress =
    !env.smtp.from || env.smtp.from.includes('.local')
      ? `LibroHub Bookstore <${env.smtp.user}>`
      : env.smtp.from;

  const actionLabel =
    purpose === 'login'
      ? 'sign in to your LibroHub account'
      : purpose === 'reset_password'
      ? 'reset your LibroHub password'
      : 'verify and activate your LibroHub account';

  try {
    await transporter.sendMail({
      from: fromAddress,
      to,
      subject: `LibroHub Verification Code: ${otp}`,
      text: `Hello ${fullName || 'Reader'}, use OTP ${otp} to ${actionLabel}. It expires in ${env.otp.expiryMinutes} minutes.`,
      html: `<p>Hello <strong>${fullName || 'Reader'}</strong>,</p><p>Use this single-use OTP to ${actionLabel}:</p><p style="font-size:24px;font-weight:700;letter-spacing:4px;margin:16px 0;">${otp}</p><p>This code expires in ${env.otp.expiryMinutes} minutes. Never share it with anyone.</p>`,
    });
  } catch (err) {
    logger.error('Gmail SMTP dispatch failed', { code: err.code, message: err.message });
    throw new AppError(
      502,
      'Failed to send email via Gmail SMTP. Verify SMTP_USER and your 16-character Google App Password in .env.',
      'EMAIL_DISPATCH_FAILED'
    );
  }

  return { delivered: true, provider: 'smtp_gmail', deliveryMode: 'live' };
}
