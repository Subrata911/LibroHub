import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { getPool, withTransaction } from '../../config/db.js';
import { ROLE_IDS, ROLES } from '../../constants/roles.js';
import { AppError } from '../../utils/AppError.js';
import { sha256 } from '../../utils/crypto.js';

const router = Router();

const acceptInviteSchema = z
  .object({
    token: z.string().min(16),
    fullName: z.string().min(2).max(120),
    phone: z.string().min(8).max(20),
    password: z.string().min(8),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

// Public endpoint to accept an admin-issued developer invitation
router.post('/invitations/accept', validateBody(acceptInviteSchema), async (req, res, next) => {
  try {
    const { token, fullName, phone, password } = req.body;
    const tokenHash = sha256(token);
    const passwordHash = await bcrypt.hash(password, 12);

    await withTransaction(async (conn) => {
      const [invites] = await conn.execute(
        `SELECT id, email, assigned_role_label AS assignedRoleLabel, invited_by AS invitedBy, expires_at AS expiresAt, accepted_at AS acceptedAt
         FROM developer_invitations
         WHERE token_hash = ? FOR UPDATE`,
        [tokenHash]
      );
      if (!invites.length || invites[0].acceptedAt || new Date(invites[0].expiresAt).getTime() < Date.now()) {
        throw new AppError(400, 'Invitation token is invalid or expired', 'INVALID_INVITE');
      }

      const inv = invites[0];
      const [existing] = await conn.execute('SELECT id FROM users WHERE LOWER(email) = ? OR phone = ?', [
        inv.email.toLowerCase(),
        phone,
      ]);
      if (existing.length) {
        throw new AppError(409, 'Email or phone already belongs to an account', 'DUPLICATE_ACCOUNT');
      }

      const [userRes] = await conn.execute(
        `INSERT INTO users (role_id, full_name, email, phone, password_hash, is_verified, status)
         VALUES (?, ?, ?, ?, ?, TRUE, 'active')`,
        [ROLE_IDS.developer, fullName.trim(), inv.email.toLowerCase(), phone.trim(), passwordHash]
      );

      const userId = userRes.insertId;
      await conn.execute('INSERT INTO user_profiles (user_id) VALUES (?)', [userId]);
      await conn.execute('INSERT INTO carts (user_id) VALUES (?)', [userId]);
      await conn.execute('INSERT INTO wishlists (user_id) VALUES (?)', [userId]);
      await conn.execute(
        `INSERT INTO developers (user_id, developer_code, assigned_role_label, status, created_by)
         VALUES (?, ?, ?, 'active', ?)`,
        [userId, `DEV-${String(userId).padStart(4, '0')}`, inv.assignedRoleLabel, inv.invitedBy]
      );
      await conn.execute('UPDATE developer_invitations SET accepted_at = NOW() WHERE id = ?', [inv.id]);
    });

    res.status(201).json({ success: true, message: 'Developer account activated' });
  } catch (err) {
    next(err);
  }
});

// Protected developer routes
router.use(authenticate, requireRole(ROLES.DEVELOPER, ROLES.ADMIN_DEVELOPER));

router.get('/dashboard', async (req, res, next) => {
  try {
    const pool = getPool();
    const [devRows] = await pool.execute(
      `SELECT developer_code AS developerCode, assigned_role_label AS assignedRoleLabel, status, created_at AS createdAt
       FROM developers WHERE user_id = ?`,
      [req.user.id]
    );
    res.json({
      success: true,
      developer: devRows[0] || null,
      permissions: req.user.permissions,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/profile', async (req, res, next) => {
  try {
    const pool = getPool();
    const [rows] = await pool.execute(
      `SELECT u.id, u.full_name AS fullName, u.email, u.phone, u.created_at AS createdAt,
              up.avatar_url AS avatarUrl, up.bio,
              d.developer_code AS developerCode, d.assigned_role_label AS assignedRoleLabel, d.status
       FROM users u
       LEFT JOIN user_profiles up ON up.user_id = u.id
       LEFT JOIN developers d ON d.user_id = u.id
       WHERE u.id = ?`,
      [req.user.id]
    );
    res.json({ success: true, profile: rows[0] });
  } catch (err) {
    next(err);
  }
});

const profileUpdateSchema = z.object({
  fullName: z.string().min(2).max(120),
  phone: z.string().min(8).max(20),
  bio: z.string().max(1000).optional().default(''),
  avatarUrl: z.string().max(500).optional().default(''),
});

router.patch('/profile', validateBody(profileUpdateSchema), async (req, res, next) => {
  try {
    const { fullName, phone, bio, avatarUrl } = req.body;
    await withTransaction(async (conn) => {
      await conn.execute('UPDATE users SET full_name = ?, phone = ? WHERE id = ?', [fullName, phone, req.user.id]);
      await conn.execute(
        `INSERT INTO user_profiles (user_id, bio, avatar_url)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE bio = VALUES(bio), avatar_url = VALUES(avatar_url)`,
        [req.user.id, bio, avatarUrl]
      );
    });

    const pool = getPool();
    const [rows] = await pool.execute(
      `SELECT u.id, u.full_name AS fullName, u.email, u.phone, u.created_at AS createdAt,
              up.avatar_url AS avatarUrl, up.bio,
              d.developer_code AS developerCode, d.assigned_role_label AS assignedRoleLabel, d.status
       FROM users u
       LEFT JOIN user_profiles up ON up.user_id = u.id
       LEFT JOIN developers d ON d.user_id = u.id
       WHERE u.id = ?`,
      [req.user.id]
    );
    res.json({ success: true, profile: rows[0] });
  } catch (err) {
    next(err);
  }
});

router.get('/tasks', async (req, res, next) => {
  try {
    const pool = getPool();
    const [tasks] = await pool.execute(
      `SELECT id, title, description, status, created_at AS createdAt
       FROM developer_tasks
       WHERE assigned_to = ?
       ORDER BY id DESC`,
      [req.user.id]
    );
    res.json({ success: true, tasks });
  } catch (err) {
    next(err);
  }
});

export default router;
