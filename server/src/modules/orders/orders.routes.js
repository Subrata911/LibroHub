import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { cancelCustomerOrder, getUserOrders, placeOrder } from './orders.service.js';

const router = Router();
router.use(authenticate);

const placeSchema = z.object({
  addressId: z.number().int().positive(),
  paymentMethod: z.enum(['card', 'netbanking', 'upi', 'cod']),
});

const cancelSchema = z.object({
  reason: z.string().max(255).optional(),
});

router.get('/my', async (req, res, next) => {
  try {
    const orders = await getUserOrders(req.user.id);
    res.json({ success: true, orders });
  } catch (err) {
    next(err);
  }
});

router.post('/', validateBody(placeSchema), async (req, res, next) => {
  try {
    const order = await placeOrder({
      userId: req.user.id,
      addressId: req.body.addressId,
      paymentMethod: req.body.paymentMethod,
    });
    res.status(201).json({ success: true, order });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/cancel', validateBody(cancelSchema), async (req, res, next) => {
  try {
    await cancelCustomerOrder({
      orderId: Number(req.params.id),
      userId: req.user.id,
      reason: req.body.reason,
    });
    res.json({ success: true, message: 'Order cancelled and inventory replenished' });
  } catch (err) {
    next(err);
  }
});

export default router;
