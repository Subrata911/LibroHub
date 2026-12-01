import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { getPool, withTransaction } from '../../config/db.js';
import { ROLE_IDS } from '../../constants/roles.js';
import { AppError } from '../../utils/AppError.js';
import { generateRandomToken, sha256 } from '../../utils/crypto.js';
import { findUserByIdentifier, issueAndSendOtp, verifyUserOtp } from '../otp/otp.service.js';

const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;

export async function issueAuthCookies(res, user) {
  const pool = getPool();
  const accessToken = jwt.sign({ sub: user.id, role: user.role }, env.jwt.accessSecret, {
    expiresIn: env.jwt.accessExpiresIn,
  });

  const refreshRaw = generateRandomToken(40);
  const refreshJwt = jwt.sign({ sub: user.id, jti: refreshRaw }, env.jwt.refreshSecret, {
    expiresIn: env.jwt.refreshExpiresIn,
  });

  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await pool.execute(
    'INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES (?, ?, ?)',
    [user.id, sha256(refreshRaw), expiresAt]
  );

  const cookieBase = {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.jwt.cookieSecure,
    path: '/',
  };

  res.cookie('accessToken', accessToken, { ...cookieBase, maxAge: 15 * 60 * 1000 });
  res.cookie('refreshToken', refreshJwt, { ...cookieBase, maxAge: 7 * 24 * 60 * 60 * 1000 });
}

export function clearAuthCookies(res) {
  res.clearCookie('accessToken', { path: '/' });
  res.clearCookie('refreshToken', { path: '/' });
}

export async function registerCustomer({ fullName, email, phone, password, otpChannel }) {
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedPhone = phone.trim();
  const passwordHash = await bcrypt.hash(password, 12);

  const createdUser = await withTransaction(async (conn) => {
    const [existing] = await conn.execute(
      'SELECT id FROM users WHERE LOWER(email) = ? OR phone = ? LIMIT 1',
      [normalizedEmail, normalizedPhone]
    );
    if (existing.length > 0) {
      throw new AppError(409, 'Email or phone number is already registered.', 'DUPLICATE_ACCOUNT');
    }

    // Customer registration is strictly locked to role_id = customer (never trusts client role)
    const [res] = await conn.execute(
      `INSERT INTO users (role_id, full_name, email, phone, password_hash, is_verified, status)
       VALUES (?, ?, ?, ?, ?, FALSE, 'pending_verification')`,
      [ROLE_IDS.customer, fullName.trim(), normalizedEmail, normalizedPhone, passwordHash]
    );

    const userId = res.insertId;
    await conn.execute('INSERT INTO user_profiles (user_id) VALUES (?)', [userId]);
    await conn.execute('INSERT INTO carts (user_id) VALUES (?)', [userId]);
    await conn.execute('INSERT INTO wishlists (user_id) VALUES (?)', [userId]);

    return {
      id: userId,
      full_name: fullName.trim(),
      email: normalizedEmail,
      phone: normalizedPhone,
    };
  });

  let otpDispatched = false;
  let deliveryMode = 'unconfigured';
  try {
    const dispatchRes = await issueAndSendOtp({
      user: createdUser,
      channel: otpChannel,
      purpose: 'register',
    });
    otpDispatched = true;
    deliveryMode = dispatchRes.deliveryMode;
  } catch (err) {
    // Keep account in pending_verification if OTP provider isn't configured yet
    if (err.code !== 'EMAIL_PROVIDER_UNCONFIGURED' && err.code !== 'WHATSAPP_PROVIDER_UNCONFIGURED') {
      throw err;
    }
  }

  return {
    userId: createdUser.id,
    otpDispatched,
    deliveryMode,
    message:
      deliveryMode === 'dev_console'
        ? 'Account created in dev mode: SMTP/WhatsApp credentials are not set in .env, so your OTP was logged to the server terminal.'
        : otpDispatched
        ? 'Registration created. Enter the OTP sent to verify your account.'
        : 'Account created in pending state, but the OTP provider is not configured in .env yet.',
  };
}

export async function loginUser({ identifier, password }) {
  const pool = getPool();
  const norm = identifier.trim().toLowerCase();
  const [rows] = await pool.execute(
    `SELECT u.id, u.full_name, u.email, u.phone, u.password_hash, u.is_verified, u.status,
            u.failed_login_attempts, u.locked_until, r.name AS role
     FROM users u
     JOIN roles r ON r.id = u.role_id
     WHERE LOWER(u.email) = ? OR u.phone = ?
     LIMIT 1`,
    [norm, identifier.trim()]
  );

  if (!rows.length) {
    throw new AppError(401, 'Invalid email/phone or password.', 'INVALID_CREDENTIALS');
  }

  const user = rows[0];

  if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
    throw new AppError(423, 'Account temporarily locked due to multiple failed login attempts.', 'ACCOUNT_LOCKED');
  }

  if (user.status === 'deactivated') {
    throw new AppError(403, 'This account has been deactivated.', 'ACCOUNT_DEACTIVATED');
  }

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    const nextFails = user.failed_login_attempts + 1;
    const lockUntil = nextFails >= MAX_FAILED_LOGINS ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000) : null;
    await pool.execute(
      'UPDATE users SET failed_login_attempts = ?, locked_until = ? WHERE id = ?',
      [nextFails, lockUntil, user.id]
    );
    throw new AppError(401, 'Invalid email/phone or password.', 'INVALID_CREDENTIALS');
  }

  if (!user.is_verified || user.status === 'pending_verification') {
    throw new AppError(403, 'Account verification is required before login.', 'ACCOUNT_UNVERIFIED');
  }

  await pool.execute(
    'UPDATE users SET failed_login_attempts = 0, locked_until = NULL, last_login_at = NOW() WHERE id = ?',
    [user.id]
  );

  return {
    id: user.id,
    fullName: user.full_name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    status: user.status,
  };
}

export async function rotateRefreshToken(refreshJwt) {
  if (!refreshJwt) throw new AppError(401, 'Missing refresh token', 'UNAUTHORIZED');
  const payload = jwt.verify(refreshJwt, env.jwt.refreshSecret);
  const tokenHash = sha256(payload.jti);

  const pool = getPool();
  const [rows] = await pool.execute(
    `SELECT rt.id, rt.user_id, rt.expires_at, rt.revoked_at, u.status, u.is_verified, r.name AS role
     FROM refresh_tokens rt
     JOIN users u ON u.id = rt.user_id
     JOIN roles r ON r.id = u.role_id
     WHERE rt.token_hash = ? LIMIT 1`,
    [tokenHash]
  );

  if (!rows.length || rows[0].revoked_at || new Date(rows[0].expires_at).getTime() < Date.now()) {
    throw new AppError(401, 'Refresh token is invalid or expired', 'UNAUTHORIZED');
  }

  if (rows[0].status !== 'active' || !rows[0].is_verified) {
    throw new AppError(403, 'Account is inactive', 'ACCOUNT_INACTIVE');
  }

  await pool.execute('UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = ?', [rows[0].id]);
  return { id: rows[0].user_id, role: rows[0].role };
}

export async function revokeRefreshToken(refreshJwt) {
  if (!refreshJwt) return;
  try {
    const payload = jwt.verify(refreshJwt, env.jwt.refreshSecret);
    const pool = getPool();
    await pool.execute('UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = ?', [sha256(payload.jti)]);
  } catch {
    // Ignore invalid/expired token on logout
  }
}

export async function requestPasswordReset({ identifier, channel }) {
  const user = await findUserByIdentifier(identifier);
  if (!user) return; // Prevent account enumeration
  await issueAndSendOtp({ user, channel, purpose: 'reset_password' });
}

export async function resetPasswordWithOtp({ identifier, channel, otp, newPassword }) {
  const user = await findUserByIdentifier(identifier);
  if (!user) throw new AppError(400, 'Invalid reset request', 'INVALID_REQUEST');

  await verifyUserOtp({
    userId: user.id,
    channel,
    purpose: 'reset_password',
    otp,
  });

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await withTransaction(async (conn) => {
    await conn.execute(
      'UPDATE users SET password_hash = ?, failed_login_attempts = 0, locked_until = NULL WHERE id = ?',
      [passwordHash, user.id]
    );
    await conn.execute('UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = ? AND revoked_at IS NULL', [user.id]);
  });
}
