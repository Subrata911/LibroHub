import { getPool, withTransaction } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';
import { generateRandomToken } from '../../utils/crypto.js';
import { computeCartSummary } from '../cart/cart.service.js';

export async function placeOrder({ userId, addressId, paymentMethod }) {
  return withTransaction(async (conn) => {
    const [addrRows] = await conn.execute(
      'SELECT id, recipient_name, phone, line1, city, state, postal_code, country FROM addresses WHERE id = ? AND user_id = ?',
      [addressId, userId]
    );
    if (!addrRows.length) {
      throw new AppError(400, 'Valid delivery address is required', 'ADDRESS_NOT_FOUND');
    }

    const [cartItems] = await conn.execute(
      `SELECT ci.id AS cartItemId, ci.edition_id AS editionId, ci.quantity,
              be.book_id AS bookId, be.format, be.price, be.discount_price AS discountPrice,
              be.tax_rate AS taxRate, be.max_per_order AS maxPerOrder,
              b.title, inv.available_qty AS availableQty
       FROM carts c
       JOIN cart_items ci ON ci.cart_id = c.id
       JOIN book_editions be ON be.id = ci.edition_id
       JOIN books b ON b.id = be.book_id
       JOIN inventory inv ON inv.edition_id = be.id
       WHERE c.user_id = ? AND b.status = 'active'
       FOR UPDATE`,
      [userId]
    );

    if (!cartItems.length) {
      throw new AppError(400, 'Your shopping cart is empty', 'EMPTY_CART');
    }

    for (const item of cartItems) {
      if (item.quantity > item.availableQty) {
        throw new AppError(409, `Insufficient stock for "${item.title}" (${item.format})`, 'INSUFFICIENT_STOCK');
      }
      if (item.quantity > item.maxPerOrder) {
        throw new AppError(400, `Quantity exceeds per-order limit for "${item.title}"`, 'ORDER_LIMIT_EXCEEDED');
      }
    }

    const summary = computeCartSummary(cartItems);
    const orderNumber = `ORD-${Date.now().toString(36).toUpperCase()}-${generateRandomToken(2).toUpperCase()}`;
    const initialOrderStatus = paymentMethod === 'cod' ? 'Confirmed' : 'Pending';

    const [orderRes] = await conn.execute(
      `INSERT INTO orders (order_number, user_id, address_snapshot, subtotal, discount_total, tax_total, shipping_fee, grand_total, order_status, payment_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`,
      [
        orderNumber,
        userId,
        JSON.stringify(addrRows[0]),
        summary.subtotal,
        summary.discountTotal,
        summary.taxTotal,
        summary.shippingFee,
        summary.grandTotal,
        initialOrderStatus,
      ]
    );

    const orderId = orderRes.insertId;

    for (const item of cartItems) {
      const unitPrice =
        item.discountPrice && Number(item.discountPrice) < Number(item.price)
          ? Number(item.discountPrice)
          : Number(item.price);

      await conn.execute(
        `INSERT INTO order_items (order_id, edition_id, book_id, title_snapshot, format_snapshot, unit_price, quantity, line_total)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [orderId, item.editionId, item.bookId, item.title, item.format, unitPrice, item.quantity, +(unitPrice * item.quantity).toFixed(2)]
      );

      await conn.execute('UPDATE inventory SET available_qty = available_qty - ? WHERE edition_id = ?', [
        item.quantity,
        item.editionId,
      ]);

      await conn.execute('UPDATE books SET sales_count = sales_count + ? WHERE id = ?', [item.quantity, item.bookId]);
    }

    await conn.execute(
      `INSERT INTO payments (order_id, method, gateway_name, amount, status)
       VALUES (?, ?, ?, ?, 'Pending')`,
      [orderId, paymentMethod, paymentMethod === 'cod' ? 'cash_on_delivery' : 'razorpay', summary.grandTotal]
    );

    const trackingId = `TRK-${generateRandomToken(5).toUpperCase()}`;
    const [shipRes] = await conn.execute(
      `INSERT INTO shipments (order_id, tracking_id, courier_name, delivery_status, eta)
       VALUES (?, ?, 'LibroExpress', 'Created', DATE_ADD(CURDATE(), INTERVAL 4 DAY))`,
      [orderId, trackingId]
    );

    await conn.execute(
      `INSERT INTO shipment_events (shipment_id, status, location, notes)
       VALUES (?, 'Created', 'Fulfillment Center', 'Order received and awaiting dispatch')`,
      [shipRes.insertId]
    );

    await conn.execute(
      'DELETE ci FROM cart_items ci JOIN carts c ON c.id = ci.cart_id WHERE c.user_id = ?',
      [userId]
    );

    return {
      id: orderId,
      orderNumber,
      grandTotal: summary.grandTotal,
      orderStatus: initialOrderStatus,
      trackingId,
    };
  });
}

export async function cancelCustomerOrder({ orderId, userId, reason }) {
  return withTransaction(async (conn) => {
    const [rows] = await conn.execute(
      'SELECT id, order_status AS orderStatus, payment_status AS paymentStatus FROM orders WHERE id = ? AND user_id = ? FOR UPDATE',
      [orderId, userId]
    );
    if (!rows.length) throw new AppError(404, 'Order not found', 'ORDER_NOT_FOUND');

    const order = rows[0];
    if (!['Pending', 'Confirmed', 'Processing'].includes(order.orderStatus)) {
      throw new AppError(400, 'Order has already been packed or dispatched and cannot be cancelled', 'CANNOT_CANCEL');
    }

    const [items] = await conn.execute('SELECT edition_id AS editionId, quantity FROM order_items WHERE order_id = ?', [
      orderId,
    ]);
    for (const item of items) {
      await conn.execute('UPDATE inventory SET available_qty = available_qty + ? WHERE edition_id = ?', [
        item.quantity,
        item.editionId,
      ]);
    }

    const nextPaymentStatus = order.paymentStatus === 'Paid' ? 'Refunded' : order.paymentStatus;
    await conn.execute(
      'UPDATE orders SET order_status = "Cancelled", payment_status = ?, cancellation_reason = ? WHERE id = ?',
      [nextPaymentStatus, reason || 'Cancelled by customer', orderId]
    );

    if (nextPaymentStatus === 'Refunded') {
      await conn.execute('UPDATE payments SET status = "Refunded" WHERE order_id = ?', [orderId]);
    }
  });
}

export async function getUserOrders(userId) {
  const pool = getPool();
  const [orders] = await pool.execute(
    `SELECT id, order_number AS orderNumber, grand_total AS grandTotal, order_status AS orderStatus,
            payment_status AS paymentStatus, created_at AS createdAt
     FROM orders
     WHERE user_id = ?
     ORDER BY id DESC`,
    [userId]
  );

  for (const order of orders) {
    const [items] = await pool.execute(
      'SELECT id, title_snapshot AS titleSnapshot, format_snapshot AS format, unit_price AS unitPrice, quantity FROM order_items WHERE order_id = ?',
      [order.id]
    );
    order.items = items;
  }

  return orders;
}
