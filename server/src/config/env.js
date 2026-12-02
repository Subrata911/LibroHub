import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

function parseList(val) {
  return String(val || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 5050),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'online_book_shop',
    connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10),
  },
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET || 'dev_insecure_access_secret_replace_in_prod',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'dev_insecure_refresh_secret_replace_in_prod',
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    cookieSecure: process.env.COOKIE_SECURE === 'true',
  },
  bootstrap: {
    adminEmails: parseList(process.env.BOOTSTRAP_ADMIN_EMAILS).slice(0, 2),
    secret: process.env.BOOTSTRAP_ADMIN_SECRET || '',
  },
  otp: {
    expiryMinutes: Number(process.env.OTP_EXPIRY_MINUTES || 10),
    maxAttempts: Number(process.env.OTP_MAX_ATTEMPTS || 5),
    resendCooldownSeconds: Number(process.env.OTP_RESEND_COOLDOWN_SECONDS || 60),
    devConsole: process.env.DEV_OTP_CONSOLE === 'true' && (process.env.NODE_ENV || 'development') !== 'production',
  },
  smtp: {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    user: (process.env.SMTP_USER || '').trim(),
    pass: (process.env.SMTP_PASS || '').replace(/\s+/g, ''),
    from: process.env.SMTP_FROM || 'LibroHub <no-reply@librohub.local>',
  },
  google: {
    clientId: (process.env.GOOGLE_CLIENT_ID || '').trim(),
  },
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || '',
    keySecret: process.env.RAZORPAY_KEY_SECRET || '',
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  },
  upload: {
    maxSizeMb: Number(process.env.MAX_UPLOAD_SIZE_MB || 5),
    dir: path.resolve(__dirname, '../../', process.env.UPLOAD_DIR || 'uploads'),
  },
};
