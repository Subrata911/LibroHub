import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { getPool } from '../config/db.js';
import { AppError } from '../utils/AppError.js';

async function loadUserWithPermissions(userId) {
  const pool = getPool();
  const [rows] = await pool.execute(
    `SELECT u.id, u.full_name, u.email, u.phone, u.is_verified, u.status, r.name AS role,
            up.bio, up.avatar_url
     FROM users u
     JOIN roles r ON r.id = u.role_id
     LEFT JOIN user_profiles up ON up.user_id = u.id
     WHERE u.id = ?`,
    [userId]
  );

  if (!rows.length) return null;
  const user = rows[0];

  const [permRows] = await pool.execute(
    `SELECT DISTINCT p.code
     FROM permissions p
     LEFT JOIN role_permissions rp ON rp.permission_id = p.id
     LEFT JOIN roles r ON r.id = rp.role_id AND r.name = ?
     LEFT JOIN developer_permissions dp ON dp.permission_id = p.id AND dp.developer_user_id = ?
     WHERE r.id IS NOT NULL OR dp.developer_user_id IS NOT NULL`,
    [user.role, user.id]
  );

  return {
    id: user.id,
    fullName: user.full_name,
    email: user.email,
    phone: user.phone,
    isVerified: Boolean(user.is_verified),
    status: user.status,
    role: user.role,
    bio: user.bio || '',
    avatarUrl: user.avatar_url || '',
    permissions: permRows.map((p) => p.code),
  };
}

function extractToken(req) {
  if (req.cookies?.accessToken) return req.cookies.accessToken;
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7);
  }
  return null;
}

export async function authenticate(req, _res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      return next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
    }

    const payload = jwt.verify(token, env.jwt.accessSecret);
    const user = await loadUserWithPermissions(payload.sub);
    if (!user) {
      return next(new AppError(401, 'Account not found', 'UNAUTHORIZED'));
    }
    if (user.status !== 'active' || !user.isVerified) {
      return next(new AppError(403, 'Account is inactive or unverified', 'ACCOUNT_INACTIVE'));
    }

    req.user = user;
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new AppError(401, 'Session expired', 'TOKEN_EXPIRED'));
    }
    return next(new AppError(401, 'Invalid authentication token', 'UNAUTHORIZED'));
  }
}

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError(403, 'Insufficient role privileges', 'FORBIDDEN'));
    }
    return next();
  };
}

export function requirePermission(...requiredPermissions) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
    }
    if (req.user.role === 'admin_developer') {
      return next();
    }
    const granted = new Set(req.user.permissions || []);
    const hasAll = requiredPermissions.every((perm) => granted.has(perm));
    if (!hasAll) {
      return next(new AppError(403, 'Missing required permission', 'FORBIDDEN'));
    }
    return next();
  };
}
