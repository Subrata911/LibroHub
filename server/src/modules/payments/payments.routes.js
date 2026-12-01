import crypto from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { getPool, withTransaction } from '../../config/db.js';
import { authenticate } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { AppError } from '../../utils/AppError.js';
import { constantTimeEqual } from '../../utils/crypto.js';

const router = Router();
router.use(authenticate);

const initSchema = z.object({
  orderId: z.number().int().positive(),
  method: z.enum(['card', 'netbanking', 'upi']),
});

const verifySchema = z.object({
  orderId: z.number().int().positive(),
  razorpayOrderId: z.string().min(4),
  razorpayPaymentId: z.string().min(4),
  razorpaySignature: z.string().min(10),
});

router.post('/initiate', validateBody(initSchema), async (req, res, next) => {
  try {
    if (!env.razorpay.keyId || !env.razorpay.keySecret) {
      throw new AppError(
        503,
        'Payment gateway is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env.',
        'PAYMENT_PROVIDER_UNCONFIGURED'
      );
    }

    const pool = getPool();
    const [orders] = await pool.execute(
      'SELECT id, order_number AS orderNumber, grand_total AS grandTotal FROM orders WHERE id = ? AND user_id = ?',
      [req.body.orderId, req.user.id]
    );
    if (!orders.length) throw new AppError(404, 'Order not found', 'ORDER_NOT_FOUND');

    const amountPaise = Math.round(Number(orders[0].grandTotal) * 100);
    const authToken = Buffer.from(`${env.razorpay.keyId}:${env.razorpay.keySecret}`).toString('base64');

    const rpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt: orders[0].orderNumber,
      }),
    });

    if (!rpRes.ok) {
      throw new AppError(502, 'Razorpay order creation failed', 'GATEWAY_ERROR');
    }
    const rpData = await rpRes.json();

    await pool.execute('UPDATE payments SET gateway_order_id = ? WHERE order_id = ?', [rpData.id, orders[0].id]);

    res.json({
      success: true,
      gatewayOrderId: rpData.id,
      amountPaise,
      currency: 'INR',
      keyId: env.razorpay.keyId,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/verify', validateBody(verifySchema), async (req, res, next) => {
  try {
    if (!env.razorpay.keySecret) {
      throw new AppError(503, 'Payment gateway secret is missing', 'PAYMENT_PROVIDER_UNCONFIGURED');
    }

    const { orderId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;
    const expectedSig = crypto
      .createHmac('sha256', env.razorpay.keySecret)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');

    if (!constantTimeEqual(expectedSig, razorpaySignature)) {
      throw new AppError(400, 'Payment signature verification failed', 'PAYMENT_SIGNATURE_INVALID');
    }

    await withTransaction(async (conn) => {
      await conn.execute(
        `UPDATE payments
         SET transaction_ref = ?, status = 'Paid', verified_at = NOW()
         WHERE order_id = ? AND gateway_order_id = ?`,
        [razorpayPaymentId, orderId, razorpayOrderId]
      );
      await conn.execute(
        `UPDATE orders
         SET payment_status = 'Paid', order_status = 'Confirmed'
         WHERE id = ? AND user_id = ?`,
        [orderId, req.user.id]
      );
    });

    res.json({ success: true, message: 'Payment verified and order confirmed' });
  } catch (err) {
    next(err);
  }
});

export default router;
