import nodemailer from 'nodemailer';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { logger } from '../../utils/logger.js';

function normalizeWhatsAppDigits(rawPhone) {
  let digits = String(rawPhone || '').replace(/[^\d]/g, '');
  if (digits.length === 10 && env.whatsapp.defaultCountryCode) {
    digits = `${env.whatsapp.defaultCountryCode}${digits}`;
  }
  return digits;
}

export async function dispatchEmailOtp({ to, otp, fullName }) {
  if (!env.smtp.host || !env.smtp.user || !env.smtp.pass) {
    if (env.otp.devConsole) {
      logger.devOnly(`EMAIL OTP for ${to}: ${otp}`);
      return { delivered: true, provider: 'dev_console', deliveryMode: 'dev_console' };
    }
    throw new AppError(
      503,
      'Email OTP service is not configured. Set SMTP_HOST, SMTP_USER, and SMTP_PASS (Gmail App Password) in .env.',
      'EMAIL_PROVIDER_UNCONFIGURED'
    );
  }

  const transporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
    auth: { user: env.smtp.user, pass: env.smtp.pass },
  });

  // Gmail rejects unverified .local sender addresses; default to SMTP_USER when placeholder is unchanged
  const fromAddress =
    !env.smtp.from || env.smtp.from.includes('.local')
      ? `LibroHub Bookstore <${env.smtp.user}>`
      : env.smtp.from;

  await transporter.sendMail({
    from: fromAddress,
    to,
    subject: 'LibroHub Verification Code (OTP)',
    text: `Hello ${fullName || 'Reader'}, your single-use LibroHub OTP is ${otp}. It expires in ${env.otp.expiryMinutes} minutes.`,
    html: `<p>Hello <strong>${fullName || 'Reader'}</strong>,</p><p>Your single-use LibroHub OTP is <strong style="font-size:20px;letter-spacing:3px;">${otp}</strong>.</p><p>This code expires in ${env.otp.expiryMinutes} minutes. Never share it with anyone.</p>`,
  });

  return { delivered: true, provider: 'smtp', deliveryMode: 'live' };
}

export async function dispatchWhatsAppOtp({ to, otp }) {
  const digits = normalizeWhatsAppDigits(to);

  if (env.whatsapp.provider === 'twilio') {
    if (!env.whatsapp.twilioAccountSid || !env.whatsapp.twilioAuthToken) {
      if (env.otp.devConsole) {
        logger.devOnly(`WHATSAPP OTP for +${digits}: ${otp}`);
        return { delivered: true, provider: 'dev_console', deliveryMode: 'dev_console' };
      }
      throw new AppError(
        503,
        'Twilio WhatsApp OTP is not configured. Set TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN in .env.',
        'WHATSAPP_PROVIDER_UNCONFIGURED'
      );
    }

    const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${env.whatsapp.twilioAccountSid}/Messages.json`;
    const authHeader = Buffer.from(`${env.whatsapp.twilioAccountSid}:${env.whatsapp.twilioAuthToken}`).toString('base64');
    const form = new URLSearchParams({
      From: env.whatsapp.twilioFrom,
      To: `whatsapp:+${digits}`,
      Body: `Your LibroHub verification OTP is ${otp}. It expires in ${env.otp.expiryMinutes} minutes.`,
    });

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      logger.error('Twilio WhatsApp dispatch failed', { status: response.status, body: errBody.slice(0, 300) });
      throw new AppError(502, 'Failed to dispatch WhatsApp OTP via Twilio', 'WHATSAPP_DISPATCH_FAILED');
    }

    return { delivered: true, provider: 'twilio_whatsapp', deliveryMode: 'live' };
  }

  // Default: Meta WhatsApp Cloud API
  if (!env.whatsapp.phoneNumberId || !env.whatsapp.apiToken) {
    if (env.otp.devConsole) {
      logger.devOnly(`WHATSAPP OTP for +${digits}: ${otp}`);
      return { delivered: true, provider: 'dev_console', deliveryMode: 'dev_console' };
    }
    throw new AppError(
      503,
      'WhatsApp OTP service is not configured. Set WHATSAPP_PHONE_NUMBER_ID and WHATSAPP_API_TOKEN (or switch WHATSAPP_PROVIDER=twilio) in .env.',
      'WHATSAPP_PROVIDER_UNCONFIGURED'
    );
  }

  const endpoint = `https://graph.facebook.com/${env.whatsapp.apiVersion}/${env.whatsapp.phoneNumberId}/messages`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.whatsapp.apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: digits,
      type: 'template',
      template: {
        name: env.whatsapp.templateName,
        language: { code: env.whatsapp.templateLang },
        components: [
          {
            type: 'body',
            parameters: [{ type: 'text', text: otp }],
          },
          {
            type: 'button',
            sub_type: 'url',
            index: '0',
            parameters: [{ type: 'text', text: otp }],
          },
        ],
      },
    }),
  });

  if (!response.ok) {
    const errBody = await response.text().catch(() => '');
    logger.error('WhatsApp API dispatch failed', { status: response.status, body: errBody.slice(0, 300) });
    throw new AppError(502, 'Failed to dispatch WhatsApp OTP via Meta Cloud API', 'WHATSAPP_DISPATCH_FAILED');
  }

  return { delivered: true, provider: 'meta_whatsapp_cloud', deliveryMode: 'live' };
}
