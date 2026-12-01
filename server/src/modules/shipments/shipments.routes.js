import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import { getPool } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';

const router = Router();
router.use(authenticate);

router.get('/order/:orderId', async (req, res, next) => {
  try {
    const pool = getPool();
    const [rows] = await pool.execute(
      `SELECT s.id, s.tracking_id AS trackingId, s.courier_name AS courierName,
              s.delivery_status AS deliveryStatus, s.eta
       FROM shipments s
       JOIN orders o ON o.id = s.order_id
       WHERE s.order_id = ? AND (o.user_id = ? OR ? IN ('developer', 'admin_developer'))`,
      [Number(req.params.orderId), req.user.id, req.user.role]
    );
    if (!rows.length) throw new AppError(404, 'Shipment record not found', 'SHIPMENT_NOT_FOUND');

    const [events] = await pool.execute(
      'SELECT id, status, location, notes, event_time AS eventTime FROM shipment_events WHERE shipment_id = ? ORDER BY id DESC',
      [rows[0].id]
    );

    res.json({ success: true, shipment: { ...rows[0], events } });
  } catch (err) {
    next(err);
  }
});

export default router;
