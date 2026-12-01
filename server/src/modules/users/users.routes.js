import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { getPool, withTransaction } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';

const router = Router();
router.use(authenticate);

const profileSchema = z.object({
  fullName: z.string().min(2).max(120),
  phone: z.string().min(8).max(20),
  bio: z.string().max(1000).optional().default(''),
});

const addressSchema = z.object({
  recipientName: z.string().min(2).max(120),
  phone: z.string().min(8).max(20),
  line1: z.string().min(4).max(255),
  city: z.string().min(2).max(100),
  state: z.string().min(2).max(100),
  postalCode: z.string().min(4).max(20),
  country: z.string().min(2).max(80).default('India'),
  isDefault: z.boolean().optional().default(false),
});

router.patch('/profile', validateBody(profileSchema), async (req, res, next) => {
  try {
    const { fullName, phone, bio } = req.body;
    await withTransaction(async (conn) => {
      await conn.execute('UPDATE users SET full_name = ?, phone = ? WHERE id = ?', [fullName, phone, req.user.id]);
      await conn.execute(
        'INSERT INTO user_profiles (user_id, bio) VALUES (?, ?) ON DUPLICATE KEY UPDATE bio = VALUES(bio)',
        [req.user.id, bio]
      );
    });
    res.json({ success: true, message: 'Profile updated' });
  } catch (err) {
    next(err);
  }
});

router.get('/addresses', async (req, res, next) => {
  try {
    const pool = getPool();
    const [rows] = await pool.execute(
      `SELECT id, recipient_name AS recipientName, phone, line1, city, state, postal_code AS postalCode, country, is_default AS isDefault
       FROM addresses
       WHERE user_id = ?
       ORDER BY is_default DESC, id DESC`,
      [req.user.id]
    );
    res.json({ success: true, addresses: rows });
  } catch (err) {
    next(err);
  }
});

router.post('/addresses', validateBody(addressSchema), async (req, res, next) => {
  try {
    const d = req.body;
    const address = await withTransaction(async (conn) => {
      if (d.isDefault) {
        await conn.execute('UPDATE addresses SET is_default = FALSE WHERE user_id = ?', [req.user.id]);
      }
      const [result] = await conn.execute(
        `INSERT INTO addresses (user_id, recipient_name, phone, line1, city, state, postal_code, country, is_default)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [req.user.id, d.recipientName, d.phone, d.line1, d.city, d.state, d.postalCode, d.country, d.isDefault]
      );
      return { id: result.insertId, ...d };
    });
    res.status(201).json({ success: true, address });
  } catch (err) {
    next(err);
  }
});

router.delete('/addresses/:id', async (req, res, next) => {
  try {
    const pool = getPool();
    const [result] = await pool.execute('DELETE FROM addresses WHERE id = ? AND user_id = ?', [
      Number(req.params.id),
      req.user.id,
    ]);
    if (result.affectedRows === 0) {
      throw new AppError(404, 'Address not found', 'NOT_FOUND');
    }
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

export default router;
