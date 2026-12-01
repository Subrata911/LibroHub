import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { getPool, withTransaction } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';

const router = Router();
router.use(authenticate);

const addSchema = z.object({
  bookId: z.number().int().positive(),
  editionId: z.number().int().positive().optional(),
});

router.get('/', async (req, res, next) => {
  try {
    const pool = getPool();
    await pool.execute('INSERT IGNORE INTO wishlists (user_id) VALUES (?)', [req.user.id]);
    const [items] = await pool.execute(
      `SELECT wi.id, wi.book_id AS bookId, wi.edition_id AS editionId, b.title, b.author
       FROM wishlists w
       JOIN wishlist_items wi ON wi.wishlist_id = w.id
       JOIN books b ON b.id = wi.book_id
       WHERE w.user_id = ?`,
      [req.user.id]
    );
    res.json({ success: true, items });
  } catch (err) {
    next(err);
  }
});

router.post('/items', validateBody(addSchema), async (req, res, next) => {
  try {
    const pool = getPool();
    await pool.execute('INSERT IGNORE INTO wishlists (user_id) VALUES (?)', [req.user.id]);
    const [[wish]] = await pool.execute('SELECT id FROM wishlists WHERE user_id = ?', [req.user.id]);
    await pool.execute(
      `INSERT INTO wishlist_items (wishlist_id, book_id, edition_id)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE edition_id = VALUES(edition_id)`,
      [wish.id, req.body.bookId, req.body.editionId || null]
    );
    res.status(201).json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.post('/items/:itemId/move-to-cart', async (req, res, next) => {
  try {
    await withTransaction(async (conn) => {
      const [rows] = await conn.execute(
        `SELECT wi.id, wi.edition_id AS editionId
         FROM wishlist_items wi
         JOIN wishlists w ON w.id = wi.wishlist_id
         WHERE wi.id = ? AND w.user_id = ?`,
        [Number(req.params.itemId), req.user.id]
      );
      if (!rows.length || !rows[0].editionId) {
        throw new AppError(400, 'Wishlist item or edition not found', 'INVALID_WISHLIST_ITEM');
      }
      await conn.execute('INSERT IGNORE INTO carts (user_id) VALUES (?)', [req.user.id]);
      const [[cart]] = await conn.execute('SELECT id FROM carts WHERE user_id = ?', [req.user.id]);
      await conn.execute(
        `INSERT INTO cart_items (cart_id, edition_id, quantity)
         VALUES (?, ?, 1)
         ON DUPLICATE KEY UPDATE quantity = quantity + 1`,
        [cart.id, rows[0].editionId]
      );
      await conn.execute('DELETE FROM wishlist_items WHERE id = ?', [rows[0].id]);
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.delete('/items/:itemId', async (req, res, next) => {
  try {
    const pool = getPool();
    await pool.execute(
      'DELETE wi FROM wishlist_items wi JOIN wishlists w ON w.id = wi.wishlist_id WHERE wi.id = ? AND w.user_id = ?',
      [Number(req.params.itemId), req.user.id]
    );
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

export default router;
