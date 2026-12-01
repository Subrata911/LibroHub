import bcrypt from 'bcryptjs';
import { env } from '../src/config/env.js';
import { getPool, withTransaction } from '../src/config/db.js';
import { ROLE_IDS } from '../src/constants/roles.js';

/**
 * Protected Admin Developer bootstrap CLI.
 * Usage: node scripts/bootstrapAdmin.js <email> <fullName> <phone> <password> <bootstrapSecret>
 */
async function bootstrapAdmin() {
  const [, , emailArg, fullName, phone, password, secret] = process.argv;
  if (!emailArg || !fullName || !phone || !password || !secret) {
    console.error('Usage: node scripts/bootstrapAdmin.js <email> <fullName> <phone> <password> <bootstrapSecret>');
    process.exit(1);
  }

  const email = emailArg.trim().toLowerCase();
  if (!env.bootstrap.secret || secret !== env.bootstrap.secret) {
    console.error('Invalid BOOTSTRAP_ADMIN_SECRET.');
    process.exit(1);
  }
  if (!env.bootstrap.adminEmails.includes(email)) {
    console.error(`Email ${email} is not listed in BOOTSTRAP_ADMIN_EMAILS.`);
    process.exit(1);
  }
  if (password.length < 10) {
    console.error('Admin password must be at least 10 characters.');
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 12);

  await withTransaction(async (conn) => {
    const [existing] = await conn.execute('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      throw new Error('User with this email already exists.');
    }

    const [adminCount] = await conn.execute(
      'SELECT COUNT(*) AS cnt FROM users WHERE role_id = ? AND status = "active"',
      [ROLE_IDS.admin_developer]
    );
    if (adminCount[0].cnt >= 2) {
      throw new Error('Maximum of 2 initial Admin Developer accounts already exist.');
    }

    const [res] = await conn.execute(
      `INSERT INTO users (role_id, full_name, email, phone, password_hash, is_verified, status)
       VALUES (?, ?, ?, ?, ?, TRUE, 'active')`,
      [ROLE_IDS.admin_developer, fullName, email, phone, passwordHash]
    );

    const userId = res.insertId;
    await conn.execute('INSERT INTO user_profiles (user_id) VALUES (?)', [userId]);
    await conn.execute('INSERT IGNORE INTO carts (user_id) VALUES (?)', [userId]);
    await conn.execute('INSERT IGNORE INTO wishlists (user_id) VALUES (?)', [userId]);
    await conn.execute(
      `INSERT INTO developers (user_id, developer_code, assigned_role_label, status, created_by)
       VALUES (?, ?, 'Admin Developer', 'active', ?)`,
      [userId, `ADM-${String(userId).padStart(4, '0')}`, userId]
    );
    await conn.execute(
      `INSERT INTO admin_audit_logs (actor_id, action_type, target_user_id, metadata)
       VALUES (?, 'BOOTSTRAP_ADMIN_CREATED', ?, ?)`,
      [userId, userId, JSON.stringify({ email })]
    );

    console.log(`Admin Developer account created for ${email} (User ID: ${userId}).`);
  });

  await getPool().end();
}

bootstrapAdmin().catch((err) => {
  console.error('Bootstrap failed:', err.message);
  process.exit(1);
});
