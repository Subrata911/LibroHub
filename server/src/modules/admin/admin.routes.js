import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { getPool, withTransaction } from '../../config/db.js';
import { ORDER_STATUSES, ROLE_IDS, ROLES } from '../../constants/roles.js';
import { clearAuthCookies } from '../auth/auth.service.js';
import {
  createDeveloperDirect,
  getAdminOverview,
  inviteDeveloper,
  listDevelopers,
  promoteDeveloperToAdmin,
  recordAuditLog,
  removeNormalDeveloper,
  setDeveloperPermissions,
  transferAdminOwnership,
  updateDeveloperStatus,
} from './admin.service.js';

const router = Router();
router.use(authenticate, requireRole(ROLES.ADMIN_DEVELOPER));

router.get('/overview', async (_req, res, next) => {
  try {
    const data = await getAdminOverview();
    res.json({ success: true, ...data });
  } catch (err) {
    next(err);
  }
});

router.get('/developers', async (req, res, next) => {
  try {
    const data = await listDevelopers(req.query.q || '');
    res.json({ success: true, ...data });
  } catch (err) {
    next(err);
  }
});

const createDevSchema = z.object({
  fullName: z.string().min(2).max(120),
  email: z.string().email(),
  phone: z.string().min(8).max(20),
  password: z.string().min(8),
  assignedRoleLabel: z.string().min(2).max(100).optional(),
});

router.post('/developers', validateBody(createDevSchema), async (req, res, next) => {
  try {
    const result = await createDeveloperDirect({
      actorId: req.user.id,
      ...req.body,
      ipAddress: req.ip,
    });
    res.status(201).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

const inviteSchema = z.object({
  email: z.string().email(),
  assignedRoleLabel: z.string().min(2).max(100).default('Normal Developer'),
});

router.post('/developers/invite', validateBody(inviteSchema), async (req, res, next) => {
  try {
    const result = await inviteDeveloper({
      actorId: req.user.id,
      ...req.body,
      ipAddress: req.ip,
    });
    res.status(201).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/developers/:userId/status',
  validateBody(z.object({ status: z.enum(['active', 'deactivated']) })),
  async (req, res, next) => {
    try {
      await updateDeveloperStatus({
        actorId: req.user.id,
        targetUserId: Number(req.params.userId),
        status: req.body.status,
        ipAddress: req.ip,
      });
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/developers/:userId', async (req, res, next) => {
  try {
    await removeNormalDeveloper({
      actorId: req.user.id,
      targetUserId: Number(req.params.userId),
      ipAddress: req.ip,
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.put(
  '/developers/:userId/permissions',
  validateBody(z.object({ permissions: z.array(z.string()) })),
  async (req, res, next) => {
    try {
      await setDeveloperPermissions({
        actorId: req.user.id,
        targetUserId: Number(req.params.userId),
        permissionCodes: req.body.permissions,
        ipAddress: req.ip,
      });
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/developers/:userId/promote', async (req, res, next) => {
  try {
    await promoteDeveloperToAdmin({
      actorId: req.user.id,
      targetUserId: Number(req.params.userId),
      ipAddress: req.ip,
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/transfer-ownership',
  validateBody(
    z.object({
      targetUserId: z.number().int().positive(),
      currentPassword: z.string().min(1),
      confirmationPhrase: z.string(),
    })
  ),
  async (req, res, next) => {
    try {
      await transferAdminOwnership({
        actorId: req.user.id,
        targetUserId: req.body.targetUserId,
        currentPassword: req.body.currentPassword,
        confirmationPhrase: req.body.confirmationPhrase,
        ipAddress: req.ip,
      });
      clearAuthCookies(res);
      res.json({ success: true, message: 'Admin ownership transferred successfully' });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/customers', async (req, res, next) => {
  try {
    const pool = getPool();
    const q = `%${String(req.query.q || '').trim()}%`;
    const [customers] = await pool.execute(
      `SELECT u.id, u.full_name AS fullName, u.email, u.phone, u.status,
              COUNT(o.id) AS orderCount
       FROM users u
       LEFT JOIN orders o ON o.user_id = u.id
       WHERE u.role_id = ?
         AND (? = '%%' OR u.full_name LIKE ? OR u.email LIKE ?)
       GROUP BY u.id
       ORDER BY u.id DESC`,
      [ROLE_IDS.customer, q, q, q]
    );
    res.json({ success: true, customers });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/customers/:id/status',
  validateBody(z.object({ status: z.enum(['active', 'deactivated']) })),
  async (req, res, next) => {
    try {
      const pool = getPool();
      const targetId = Number(req.params.id);
      await pool.execute('UPDATE users SET status = ? WHERE id = ? AND role_id = ?', [
        req.body.status,
        targetId,
        ROLE_IDS.customer,
      ]);
      await recordAuditLog(pool, {
        actorId: req.user.id,
        actionType: `CUSTOMER_${req.body.status.toUpperCase()}`,
        targetUserId: targetId,
        ipAddress: req.ip,
      });
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/orders', async (_req, res, next) => {
  try {
    const pool = getPool();
    const [orders] = await pool.execute(
      `SELECT o.id, o.order_number AS orderNumber, o.grand_total AS grandTotal,
              o.order_status AS orderStatus, o.payment_status AS paymentStatus,
              o.created_at AS createdAt, u.full_name AS customerName, u.email AS customerEmail
       FROM orders o
       JOIN users u ON u.id = o.user_id
       ORDER BY o.id DESC LIMIT 100`
    );
    res.json({ success: true, orders });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/orders/:id/status',
  validateBody(z.object({ orderStatus: z.enum(ORDER_STATUSES) })),
  async (req, res, next) => {
    try {
      const orderId = Number(req.params.id);
      const { orderStatus } = req.body;
      await withTransaction(async (conn) => {
        await conn.execute('UPDATE orders SET order_status = ? WHERE id = ?', [orderStatus, orderId]);
        if (orderStatus === 'Shipped' || orderStatus === 'Delivered') {
          const deliveryStatus = orderStatus === 'Delivered' ? 'Delivered' : 'In Transit';
          await conn.execute('UPDATE shipments SET delivery_status = ? WHERE order_id = ?', [deliveryStatus, orderId]);
          const [[ship]] = await conn.execute('SELECT id FROM shipments WHERE order_id = ?', [orderId]);
          if (ship) {
            await conn.execute(
              'INSERT INTO shipment_events (shipment_id, status, location, notes) VALUES (?, ?, ?, ?)',
              [ship.id, deliveryStatus, deliveryStatus === 'Delivered' ? 'Customer Address' : 'Regional Hub', `Updated by admin to ${orderStatus}`]
            );
          }
        }
        await recordAuditLog(conn, {
          actorId: req.user.id,
          actionType: 'ORDER_STATUS_UPDATED',
          metadata: { orderId, orderStatus },
          ipAddress: req.ip,
        });
      });
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/reports', async (_req, res, next) => {
  try {
    const pool = getPool();
    const [[daily]] = await pool.execute(
      `SELECT COALESCE(SUM(grand_total), 0) AS total
       FROM orders WHERE DATE(created_at) = CURDATE() AND order_status NOT IN ('Cancelled', 'Refunded')`
    );
    const [[monthly]] = await pool.execute(
      `SELECT COALESCE(SUM(grand_total), 0) AS total
       FROM orders WHERE YEAR(created_at) = YEAR(CURDATE()) AND MONTH(created_at) = MONTH(CURDATE()) AND order_status NOT IN ('Cancelled', 'Refunded')`
    );
    const [[totalRev]] = await pool.execute(
      `SELECT COALESCE(SUM(grand_total), 0) AS total
       FROM orders WHERE order_status NOT IN ('Cancelled', 'Refunded')`
    );
    const [bestSellingBooks] = await pool.execute(
      `SELECT b.id, b.title, b.author, COALESCE(SUM(oi.quantity), 0) AS unitsSold, COALESCE(SUM(oi.line_total), 0) AS revenue
       FROM order_items oi
       JOIN books b ON b.id = oi.book_id
       JOIN orders o ON o.id = oi.order_id
       WHERE o.order_status NOT IN ('Cancelled', 'Refunded')
       GROUP BY b.id
       ORDER BY unitsSold DESC
       LIMIT 10`
    );

    res.json({
      success: true,
      dailySales: Number(daily.total || 0),
      monthlySales: Number(monthly.total || 0),
      totalRevenue: Number(totalRev.total || 0),
      bestSellingBooks,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/audit-logs', async (_req, res, next) => {
  try {
    const pool = getPool();
    const [logs] = await pool.execute(
      `SELECT l.id, l.actor_id AS actorId, ua.email AS actorEmail, l.action_type AS actionType,
              l.target_user_id AS targetUserId, ut.email AS targetEmail, l.ip_address AS ipAddress, l.created_at AS createdAt
       FROM admin_audit_logs l
       LEFT JOIN users ua ON ua.id = l.actor_id
       LEFT JOIN users ut ON ut.id = l.target_user_id
       ORDER BY l.id DESC LIMIT 100`
    );
    res.json({ success: true, logs });
  } catch (err) {
    next(err);
  }
});

export default router;
