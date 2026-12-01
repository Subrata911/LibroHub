import { getPool } from '../../config/db.js';

export function computeCartSummary(items) {
  let subtotal = 0;
  let discountTotal = 0;
  let taxTotal = 0;
  let itemCount = 0;

  for (const item of items) {
    const unitList = Number(item.price);
    const unitEffective = item.discountPrice && Number(item.discountPrice) < unitList ? Number(item.discountPrice) : unitList;
    const qty = Number(item.quantity);
    const lineList = unitList * qty;
    const lineEffective = unitEffective * qty;
    const lineDiscount = Math.max(0, lineList - lineEffective);
    const lineTax = +(lineEffective * (Number(item.taxRate || 0) / 100)).toFixed(2);

    subtotal += lineList;
    discountTotal += lineDiscount;
    taxTotal += lineTax;
    itemCount += qty;
  }

  const netBeforeShipping = subtotal - discountTotal;
  const shippingFee = netBeforeShipping === 0 || netBeforeShipping >= 499 ? 0 : 49;
  const grandTotal = +(netBeforeShipping + taxTotal + shippingFee).toFixed(2);

  return {
    subtotal: +subtotal.toFixed(2),
    discountTotal: +discountTotal.toFixed(2),
    taxTotal: +taxTotal.toFixed(2),
    shippingFee: +shippingFee.toFixed(2),
    grandTotal,
    itemCount,
  };
}

export async function getUserCart(userId, connOverride = null) {
  const db = connOverride || getPool();
  await db.execute('INSERT IGNORE INTO carts (user_id) VALUES (?)', [userId]);

  const [items] = await db.execute(
    `SELECT ci.id, ci.quantity, be.id AS editionId, be.book_id AS bookId, be.format, be.price,
            be.discount_price AS discountPrice, be.tax_rate AS taxRate, be.max_per_order AS maxPerOrder,
            b.title, b.author, COALESCE(inv.available_qty, 0) AS availableQty
     FROM carts c
     JOIN cart_items ci ON ci.cart_id = c.id
     JOIN book_editions be ON be.id = ci.edition_id
     JOIN books b ON b.id = be.book_id
     LEFT JOIN inventory inv ON inv.edition_id = be.id
     WHERE c.user_id = ? AND b.status = 'active'`,
    [userId]
  );

  const normalized = items.map((i) => ({
    ...i,
    price: Number(i.price),
    discountPrice: i.discountPrice ? Number(i.discountPrice) : null,
    effectivePrice: i.discountPrice && Number(i.discountPrice) < Number(i.price) ? Number(i.discountPrice) : Number(i.price),
  }));

  return {
    items: normalized,
    summary: computeCartSummary(normalized),
  };
}
