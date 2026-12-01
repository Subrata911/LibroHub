import { env } from '../../config/env.js';
import { getPool, withTransaction } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';
import { constantTimeEqual, generateNumericOtp, sha256 } from '../../utils/crypto.js';
import { dispatchEmailOtp, dispatchWhatsAppOtp } from './otp.providers.js';

export async function findUserByIdentifier(identifier) {
  const pool = getPool();
  const normalized = String(identifier).trim().toLowerCase();
  const [rows] = await pool.execute(
    `SELECT u.id, u.full_name, u.email, u.phone, u.is_verified, u.status, r.name AS role
     FROM users u
     JOIN roles r ON r.id = u.role_id
     WHERE LOWER(u.email) = ? OR u.phone = ?
     LIMIT 1`,
    [normalized, String(identifier).trim()]
  );
  return rows[0] || null;
}

export async function issueAndSendOtp({ user, channel, purpose }) {
  const pool = getPool();

  // Enforce resend cooldown
  const [recent] = await pool.execute(
    `SELECT created_at
     FROM otp_verifications
     WHERE user_id = ? AND channel = ? AND purpose = ?
     ORDER BY id DESC LIMIT 1`,
    [user.id, channel, purpose]
  );

  if (recent.length > 0) {
    const elapsedSec = Math.floor((Date.now() - new Date(recent[0].created_at).getTime()) / 1000);
    if (elapsedSec < env.otp.resendCooldownSeconds) {
      const waitSec = env.otp.resendCooldownSeconds - elapsedSec;
      throw new AppError(429, `Please wait ${waitSec}s before requesting another OTP.`, 'OTP_COOLDOWN', {
        retryAfterSeconds: waitSec,
      });
    }
  }

  const otp = generateNumericOtp(6);
  const otpHash = sha256(`${user.id}:${purpose}:${otp}`);
  const expiresAt = new Date(Date.now() + env.otp.expiryMinutes * 60 * 1000);

  // Invalidate prior unused OTPs for the same user + purpose
  await pool.execute(
    `UPDATE otp_verifications
     SET used_at = NOW()
     WHERE user_id = ? AND purpose = ? AND used_at IS NULL`,
    [user.id, purpose]
  );

  await pool.execute(
    `INSERT INTO otp_verifications (user_id, channel, purpose, otp_hash, attempts, max_attempts, expires_at)
     VALUES (?, ?, ?, ?, 0, ?, ?)`,
    [user.id, channel, purpose, otpHash, env.otp.maxAttempts, expiresAt]
  );

  let delivery;
  if (channel === 'whatsapp') {
    delivery = await dispatchWhatsAppOtp({ to: user.phone, otp });
  } else {
    delivery = await dispatchEmailOtp({ to: user.email, otp, fullName: user.full_name });
  }

  return {
    cooldownSeconds: env.otp.resendCooldownSeconds,
    deliveryMode: delivery.deliveryMode,
    provider: delivery.provider,
  };
}

export async function verifyUserOtp({ userId, channel, purpose, otp }) {
  return withTransaction(async (conn) => {
    const [rows] = await conn.execute(
      `SELECT id, otp_hash, attempts, max_attempts, expires_at
       FROM otp_verifications
       WHERE user_id = ? AND channel = ? AND purpose = ? AND used_at IS NULL
       ORDER BY id DESC LIMIT 1
       FOR UPDATE`,
      [userId, channel, purpose]
    );

    if (!rows.length) {
      throw new AppError(400, 'No active OTP found. Please request a new code.', 'OTP_NOT_FOUND');
    }

    const record = rows[0];
    if (new Date(record.expires_at).getTime() < Date.now()) {
      await conn.execute('UPDATE otp_verifications SET used_at = NOW() WHERE id = ?', [record.id]);
      throw new AppError(400, 'OTP has expired. Please request a new code.', 'OTP_EXPIRED');
    }

    if (record.attempts >= record.max_attempts) {
      await conn.execute('UPDATE otp_verifications SET used_at = NOW() WHERE id = ?', [record.id]);
      throw new AppError(429, 'Maximum OTP verification attempts exceeded. Request a new code.', 'OTP_MAX_ATTEMPTS');
    }

    const expectedHash = sha256(`${userId}:${purpose}:${otp}`);
    if (!constantTimeEqual(record.otp_hash, expectedHash)) {
      const nextAttempts = record.attempts + 1;
      await conn.execute(
        `UPDATE otp_verifications
         SET attempts = ?, used_at = IF(? >= max_attempts, NOW(), NULL)
         WHERE id = ?`,
        [nextAttempts, nextAttempts, record.id]
      );
      throw new AppError(400, 'Invalid OTP code.', 'OTP_INVALID', {
        attemptsRemaining: Math.max(0, record.max_attempts - nextAttempts),
      });
    }

    await conn.execute('UPDATE otp_verifications SET used_at = NOW() WHERE id = ?', [record.id]);
    return true;
  });
}
