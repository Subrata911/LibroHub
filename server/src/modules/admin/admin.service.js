import bcrypt from 'bcryptjs';
import nodemailer from 'nodemailer';
import { env } from '../../config/env.js';
import { getPool, withTransaction } from '../../config/db.js';
import { ROLE_IDS } from '../../constants/roles.js';
import { AppError } from '../../utils/AppError.js';
import { generateRandomToken, sha256 } from '../../utils/crypto.js';

export async function recordAuditLog(connOrPool, { actorId, actionType, targetUserId = null, metadata = null, ipAddress = null }) {
  await connOrPool.execute(
    `INSERT INTO admin_audit_logs (actor_id, action_type, target_user_id, metadata, ip_address)
     VALUES (?, ?, ?, ?, ?)`,
    [actorId, actionType, targetUserId, metadata ? JSON.stringify(metadata) : null, ipAddress]
  );
}

export async function getAdminOverview() {
  const pool = getPool();
  const [[cust]] = await pool.execute('SELECT COUNT(*) AS cnt FROM users WHERE role_id = ?', [ROLE_IDS.customer]);
  const [[devs]] = await pool.execute('SELECT COUNT(*) AS cnt FROM users WHERE role_id IN (?, ?)', [
    ROLE_IDS.developer,
    ROLE_IDS.admin_developer,
  ]);
  const [[books]] = await pool.execute("SELECT COUNT(*) AS cnt FROM books WHERE status = 'active'");
  const [[orders]] = await pool.execute(
    `SELECT COUNT(*) AS totalOrders,
            SUM(CASE WHEN order_status IN ('Pending', 'Confirmed', 'Processing', 'Packed') THEN 1 ELSE 0 END) AS pendingOrders,
            SUM(CASE WHEN order_status = 'Delivered' THEN 1 ELSE 0 END) AS completedOrders,
            COALESCE(SUM(CASE WHEN order_status NOT IN ('Cancelled', 'Refunded') THEN grand_total ELSE 0 END), 0) AS totalSales
     FROM orders`
  );

  const [recentActivities] = await pool.execute(
    `SELECT l.id, l.actor_id AS actorId, ua.email AS actorEmail, l.action_type AS actionType,
            l.target_user_id AS targetUserId, ut.email AS targetEmail, l.created_at AS createdAt
     FROM admin_audit_logs l
     LEFT JOIN users ua ON ua.id = l.actor_id
     LEFT JOIN users ut ON ut.id = l.target_user_id
     ORDER BY l.id DESC LIMIT 15`
  );

  return {
    metrics: {
      totalCustomers: Number(cust.cnt || 0),
      totalDevelopers: Number(devs.cnt || 0),
      totalBooks: Number(books.cnt || 0),
      totalOrders: Number(orders.totalOrders || 0),
      pendingOrders: Number(orders.pendingOrders || 0),
      completedOrders: Number(orders.completedOrders || 0),
      totalSales: Number(orders.totalSales || 0),
    },
    recentActivities,
  };
}

export async function listDevelopers(searchQuery = '') {
  const pool = getPool();
  const q = `%${searchQuery.trim()}%`;
  const [rows] = await pool.execute(
    `SELECT u.id AS userId, u.full_name AS fullName, u.email, u.phone, u.status, r.name AS role,
            d.developer_code AS developerCode, d.assigned_role_label AS assignedRoleLabel
     FROM users u
     JOIN roles r ON r.id = u.role_id
     LEFT JOIN developers d ON d.user_id = u.id
     WHERE u.role_id IN (?, ?)
       AND (? = '%%' OR u.full_name LIKE ? OR u.email LIKE ? OR d.developer_code LIKE ?)
     ORDER BY u.role_id DESC, u.id ASC`,
    [ROLE_IDS.developer, ROLE_IDS.admin_developer, q, q, q, q]
  );

  const [permissionsCatalog] = await pool.execute('SELECT id, code, description FROM permissions ORDER BY id ASC');

  for (const dev of rows) {
    const [permRows] = await pool.execute(
      `SELECT p.code
       FROM developer_permissions dp
       JOIN permissions p ON p.id = dp.permission_id
       WHERE dp.developer_user_id = ?`,
      [dev.userId]
    );
    dev.permissions = permRows.map((p) => p.code);
  }

  return { developers: rows, permissionsCatalog };
}

export async function createDeveloperDirect({ actorId, fullName, email, phone, password, assignedRoleLabel, ipAddress }) {
  const passwordHash = await bcrypt.hash(password, 12);
  const normEmail = email.trim().toLowerCase();

  return withTransaction(async (conn) => {
    const [existing] = await conn.execute('SELECT id FROM users WHERE LOWER(email) = ? OR phone = ?', [
      normEmail,
      phone.trim(),
    ]);
    if (existing.length) throw new AppError(409, 'Email or phone already registered', 'DUPLICATE_ACCOUNT');

    const [res] = await conn.execute(
      `INSERT INTO users (role_id, full_name, email, phone, password_hash, is_verified, status)
       VALUES (?, ?, ?, ?, ?, TRUE, 'active')`,
      [ROLE_IDS.developer, fullName.trim(), normEmail, phone.trim(), passwordHash]
    );
    const userId = res.insertId;

    await conn.execute('INSERT INTO user_profiles (user_id) VALUES (?)', [userId]);
    await conn.execute('INSERT INTO carts (user_id) VALUES (?)', [userId]);
    await conn.execute('INSERT INTO wishlists (user_id) VALUES (?)', [userId]);
    await conn.execute(
      `INSERT INTO developers (user_id, developer_code, assigned_role_label, status, created_by)
       VALUES (?, ?, ?, 'active', ?)`,
      [userId, `DEV-${String(userId).padStart(4, '0')}`, assignedRoleLabel || 'Normal Developer', actorId]
    );

    await recordAuditLog(conn, {
      actorId,
      actionType: 'DEVELOPER_CREATED',
      targetUserId: userId,
      metadata: { email: normEmail, assignedRoleLabel },
      ipAddress,
    });

    return { userId };
  });
}

export async function inviteDeveloper({ actorId, email, assignedRoleLabel, ipAddress }) {
  const pool = getPool();
  const normEmail = email.trim().toLowerCase();
  const rawToken = generateRandomToken(24);
  const tokenHash = sha256(rawToken);
  const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);

  await pool.execute(
    `INSERT INTO developer_invitations (email, assigned_role_label, token_hash, invited_by, expires_at)
     VALUES (?, ?, ?, ?, ?)`,
    [normEmail, assignedRoleLabel, tokenHash, actorId, expiresAt]
  );

  await recordAuditLog(pool, {
    actorId,
    actionType: 'DEVELOPER_INVITED',
    metadata: { email: normEmail, assignedRoleLabel },
    ipAddress,
  });

  if (!env.smtp.host || !env.smtp.user || !env.smtp.pass) {
    return {
      emailed: false,
      message: 'Invitation recorded in database. SMTP is not configured in .env to send email automatically.',
    };
  }

  const transporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
    auth: { user: env.smtp.user, pass: env.smtp.pass },
  });

  const acceptUrl = `${env.clientUrl}/accept-invite?token=${rawToken}`;
  await transporter.sendMail({
    from: env.smtp.from,
    to: normEmail,
    subject: 'LibroHub Developer Invitation',
    text: `You have been invited as a ${assignedRoleLabel}. Accept here: ${acceptUrl}`,
  });

  return { emailed: true, message: 'Invitation email dispatched.' };
}

export async function updateDeveloperStatus({ actorId, targetUserId, status, ipAddress }) {
  return withTransaction(async (conn) => {
    const [rows] = await conn.execute('SELECT id, role_id AS roleId FROM users WHERE id = ? FOR UPDATE', [targetUserId]);
    if (!rows.length) throw new AppError(404, 'Developer not found', 'NOT_FOUND');
    if (rows[0].roleId === ROLE_IDS.admin_developer) {
      throw new AppError(403, 'Admin Developer accounts cannot be deactivated or removed directly.', 'ADMIN_PROTECTED');
    }

    await conn.execute('UPDATE users SET status = ? WHERE id = ?', [status, targetUserId]);
    await conn.execute('UPDATE developers SET status = ? WHERE user_id = ?', [status, targetUserId]);
    if (status === 'deactivated') {
      await conn.execute('UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = ? AND revoked_at IS NULL', [targetUserId]);
    }

    await recordAuditLog(conn, {
      actorId,
      actionType: `DEVELOPER_${status.toUpperCase()}`,
      targetUserId,
      ipAddress,
    });
  });
}

export async function removeNormalDeveloper({ actorId, targetUserId, ipAddress }) {
  return withTransaction(async (conn) => {
    const [rows] = await conn.execute('SELECT id, role_id AS roleId FROM users WHERE id = ? FOR UPDATE', [targetUserId]);
    if (!rows.length) throw new AppError(404, 'Developer not found', 'NOT_FOUND');
    if (rows[0].roleId !== ROLE_IDS.developer) {
      throw new AppError(403, 'Only Normal Developer accounts can be removed.', 'ADMIN_PROTECTED');
    }

    await recordAuditLog(conn, {
      actorId,
      actionType: 'DEVELOPER_REMOVED',
      targetUserId,
      ipAddress,
    });
    await conn.execute('DELETE FROM users WHERE id = ?', [targetUserId]);
  });
}

export async function setDeveloperPermissions({ actorId, targetUserId, permissionCodes, ipAddress }) {
  return withTransaction(async (conn) => {
    const [rows] = await conn.execute('SELECT id, role_id AS roleId FROM users WHERE id = ?', [targetUserId]);
    if (!rows.length || rows[0].roleId !== ROLE_IDS.developer) {
      throw new AppError(404, 'Normal developer not found', 'NOT_FOUND');
    }

    await conn.execute('DELETE FROM developer_permissions WHERE developer_user_id = ?', [targetUserId]);

    if (permissionCodes.length > 0) {
      const placeholders = permissionCodes.map(() => '?').join(',');
      const [perms] = await conn.execute(`SELECT id FROM permissions WHERE code IN (${placeholders})`, permissionCodes);
      for (const perm of perms) {
        await conn.execute(
          'INSERT INTO developer_permissions (developer_user_id, permission_id, granted_by) VALUES (?, ?, ?)',
          [targetUserId, perm.id, actorId]
        );
      }
    }

    await recordAuditLog(conn, {
      actorId,
      actionType: 'DEVELOPER_PERMISSIONS_UPDATED',
      targetUserId,
      metadata: { permissions: permissionCodes },
      ipAddress,
    });
  });
}

export async function promoteDeveloperToAdmin({ actorId, targetUserId, ipAddress }) {
  return withTransaction(async (conn) => {
    const [rows] = await conn.execute('SELECT id, role_id AS roleId, status FROM users WHERE id = ? FOR UPDATE', [
      targetUserId,
    ]);
    if (!rows.length || rows[0].roleId !== ROLE_IDS.developer) {
      throw new AppError(400, 'Target must be an existing Normal Developer', 'INVALID_TARGET');
    }
    if (rows[0].status !== 'active') {
      throw new AppError(400, 'Cannot promote an inactive developer', 'TARGET_INACTIVE');
    }

    await conn.execute('UPDATE users SET role_id = ? WHERE id = ?', [ROLE_IDS.admin_developer, targetUserId]);
    await conn.execute("UPDATE developers SET assigned_role_label = 'Admin Developer' WHERE user_id = ?", [targetUserId]);

    await recordAuditLog(conn, {
      actorId,
      actionType: 'DEVELOPER_PROMOTED_TO_ADMIN',
      targetUserId,
      ipAddress,
    });
  });
}

/**
 * Transfers Admin ownership atomically:
 * - Requires re-authentication (currentPassword) and explicit confirmation phrase.
 * - Target becomes Admin Developer; current Admin becomes Normal Developer.
 * - Ensures at least 1 active Admin account remains at all times.
 * - Revokes refresh tokens for both accounts and records audit log.
 */
export async function transferAdminOwnership({ actorId, targetUserId, currentPassword, confirmationPhrase, ipAddress }) {
  if (confirmationPhrase !== 'TRANSFER ADMIN OWNERSHIP') {
    throw new AppError(400, 'Invalid confirmation phrase', 'CONFIRMATION_REQUIRED');
  }
  if (actorId === targetUserId) {
    throw new AppError(400, 'Cannot transfer Admin ownership to yourself', 'INVALID_TARGET');
  }

  return withTransaction(async (conn) => {
    const [actorRows] = await conn.execute(
      'SELECT id, role_id AS roleId, password_hash AS passwordHash, status FROM users WHERE id = ? FOR UPDATE',
      [actorId]
    );
    if (!actorRows.length || actorRows[0].roleId !== ROLE_IDS.admin_developer) {
      throw new AppError(403, 'Only an Admin Developer can transfer Admin ownership', 'FORBIDDEN');
    }

    const validPass = await bcrypt.compare(currentPassword, actorRows[0].passwordHash);
    if (!validPass) {
      throw new AppError(401, 'Re-authentication failed: incorrect password', 'REAUTH_FAILED');
    }

    const [targetRows] = await conn.execute(
      'SELECT id, role_id AS roleId, status FROM users WHERE id = ? FOR UPDATE',
      [targetUserId]
    );
    if (!targetRows.length || targetRows[0].roleId !== ROLE_IDS.developer || targetRows[0].status !== 'active') {
      throw new AppError(400, 'Target must be an active Normal Developer', 'INVALID_TARGET');
    }

    // Promote target to Admin Developer and demote actor to Normal Developer
    await conn.execute('UPDATE users SET role_id = ? WHERE id = ?', [ROLE_IDS.admin_developer, targetUserId]);
    await conn.execute("UPDATE developers SET assigned_role_label = 'Admin Developer' WHERE user_id = ?", [targetUserId]);

    await conn.execute('UPDATE users SET role_id = ? WHERE id = ?', [ROLE_IDS.developer, actorId]);
    await conn.execute("UPDATE developers SET assigned_role_label = 'Normal Developer' WHERE user_id = ?", [actorId]);

    // Verify invariant: at least 1 active Admin Developer remains
    const [[adminCnt]] = await conn.execute(
      'SELECT COUNT(*) AS cnt FROM users WHERE role_id = ? AND status = "active"',
      [ROLE_IDS.admin_developer]
    );
    if (Number(adminCnt.cnt) < 1) {
      throw new AppError(500, 'Admin invariant violated: at least one active Admin is required', 'ADMIN_INVARIANT');
    }

    await conn.execute('UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id IN (?, ?) AND revoked_at IS NULL', [
      actorId,
      targetUserId,
    ]);

    await recordAuditLog(conn, {
      actorId,
      actionType: 'ADMIN_OWNERSHIP_TRANSFERRED',
      targetUserId,
      metadata: { previousAdminId: actorId, newAdminId: targetUserId },
      ipAddress,
    });
  });
}
