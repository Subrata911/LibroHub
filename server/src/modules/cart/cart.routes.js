import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { getPool } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';
import { getUserCart } from './cart.service.js';

const router = Router();
router.use(authenticate);

const addSchema = z.object({
  editionId: z.number().int().positive(),
  quantity: z.number().int().min(1).max(20).default(1),
});

const patchSchema = z.object({
  quantity: z.number().int().min(0).max(20),
});

router.get('/', async (req, res, next) => {
  try {
    const cart = await getUserCart(req.user.id);
    res.json({ success: true, ...cart });
  } catch (err) {
    next(err);
  }
});

router.post('/items', validateBody(addSchema), async (req, res, next) => {
  try {
    const pool = getPool();
    const { editionId, quantity } = req.body;
    const [edRows] = await pool.execute(
      `SELECT be.id, be.max_per_order AS maxPerOrder, COALESCE(inv.available_qty, 0) AS availableQty
       FROM book_editions be
       JOIN books b ON b.id = be.book_id
       LEFT JOIN inventory inv ON inv.edition_id = be.id
       WHERE be.id = ? AND b.status = 'active'`,
      [editionId]
    );
    if (!edRows.length) throw new AppError(404, 'Book edition not found', 'EDITION_NOT_FOUND');

    await pool.execute('INSERT IGNORE INTO carts (user_id) VALUES (?)', [req.user.id]);
    const [[cart]] = await pool.execute('SELECT id FROM carts WHERE user_id = ?', [req.user.id]);
    const [existing] = await pool.execute('SELECT id, quantity FROM cart_items WHERE cart_id = ? AND edition_id = ?', [
      cart.id,
      editionId,
    ]);
    const targetQty = (existing[0]?.quantity || 0) + quantity;
    if (targetQty > edRows[0].availableQty) {
      throw new AppError(400, 'Requested quantity exceeds available stock', 'INSUFFICIENT_STOCK');
    }
    if (targetQty > edRows[0].maxPerOrder) {
      throw new AppError(400, `Per-order limit is ${edRows[0].maxPerOrder} for this edition`, 'ORDER_LIMIT_EXCEEDED');
    }

    await pool.execute(
      `INSERT INTO cart_items (cart_id, edition_id, quantity)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE quantity = VALUES(quantity)`,
      [cart.id, editionId, targetQty]
    );

    const updated = await getUserCart(req.user.id);
    res.status(201).json({ success: true, ...updated });
  } catch (err) {
    next(err);
  }
});

router.patch('/items/:itemId', validateBody(patchSchema), async (req, res, next) => {
  try {
    const pool = getPool();
    const itemId = Number(req.params.itemId);
    const { quantity } = req.body;

    if (quantity === 0) {
      await pool.execute(
        'DELETE ci FROM cart_items ci JOIN carts c ON c.id = ci.cart_id WHERE ci.id = ? AND c.user_id = ?',
        [itemId, req.user.id]
      );
    } else {
      const [rows] = await pool.execute(
        `SELECT ci.id, be.max_per_order AS maxPerOrder, COALESCE(inv.available_qty, 0) AS availableQty
         FROM cart_items ci
         JOIN carts c ON c.id = ci.cart_id
         JOIN book_editions be ON be.id = ci.edition_id
         LEFT JOIN inventory inv ON inv.edition_id = be.id
         WHERE ci.id = ? AND c.user_id = ?`,
        [itemId, req.user.id]
      );
      if (!rows.length) throw new AppError(404, 'Cart item not found', 'NOT_FOUND');
      if (quantity > rows[0].availableQty) throw new AppError(400, 'Requested quantity exceeds stock', 'INSUFFICIENT_STOCK');
      if (quantity > rows[0].maxPerOrder) throw new AppError(400, 'Exceeds per-order limit', 'ORDER_LIMIT_EXCEEDED');
      await pool.execute('UPDATE cart_items SET quantity = ? WHERE id = ?', [quantity, itemId]);
    }

    const updated = await getUserCart(req.user.id);
    res.json({ success: true, ...updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/items/:itemId', async (req, res, next) => {
  try {
    const pool = getPool();
    await pool.execute(
      'DELETE ci FROM cart_items ci JOIN carts c ON c.id = ci.cart_id WHERE ci.id = ? AND c.user_id = ?',
      [Number(req.params.itemId), req.user.id]
    );
    const updated = await getUserCart(req.user.id);
    res.json({ success: true, ...updated });
  } catch (err) {
    next(err);
  }
});

export default router;
