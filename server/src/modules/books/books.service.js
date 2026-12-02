import { getPool, withTransaction } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';

function mapBookRow(row) {
  return {
    id: row.id,
    categoryId: row.category_id,
    categoryName: row.category_name,
    title: row.title,
    slug: row.slug,
    author: row.author,
    publisher: row.publisher,
    description: row.description,
    language: row.language,
    pages: row.pages,
    publicationDate: row.publication_date,
    coverUrl: row.cover_url,
    isFeatured: Boolean(row.is_featured),
    isTrending: Boolean(row.is_trending),
    salesCount: row.sales_count,
    avgRating: Number(row.avg_rating || 0),
    reviewCount: row.review_count || 0,
    status: row.status,
    minPrice: Number(row.min_price || 0),
    totalStock: Number(row.total_stock || 0),
    defaultEdition: row.default_edition_id
      ? {
          id: row.default_edition_id,
          format: row.default_format,
          price: Number(row.default_price),
          discountPrice: row.default_discount_price ? Number(row.default_discount_price) : null,
          availableQty: Number(row.default_available_qty || 0),
        }
      : null,
  };
}

const BOOK_SUMMARY_SELECT = `
  SELECT b.*, c.name AS category_name,
         MIN(COALESCE(be.discount_price, be.price)) AS min_price,
         COALESCE(SUM(inv.available_qty), 0) AS total_stock,
         SUBSTRING_INDEX(GROUP_CONCAT(be.id ORDER BY be.id ASC), ',', 1) AS default_edition_id,
         SUBSTRING_INDEX(GROUP_CONCAT(be.format ORDER BY be.id ASC), ',', 1) AS default_format,
         SUBSTRING_INDEX(GROUP_CONCAT(be.price ORDER BY be.id ASC), ',', 1) AS default_price,
         SUBSTRING_INDEX(GROUP_CONCAT(COALESCE(be.discount_price, '') ORDER BY be.id ASC), ',', 1) AS default_discount_price,
         SUBSTRING_INDEX(GROUP_CONCAT(COALESCE(inv.available_qty, 0) ORDER BY be.id ASC), ',', 1) AS default_available_qty
  FROM books b
  JOIN book_categories c ON c.id = b.category_id
  LEFT JOIN book_editions be ON be.book_id = b.id
  LEFT JOIN inventory inv ON inv.edition_id = be.id
`;

export async function getHomeCatalog() {
  const pool = getPool();
  const [categories] = await pool.execute('SELECT id, name, slug FROM book_categories ORDER BY name ASC');
  const [featured] = await pool.execute(`${BOOK_SUMMARY_SELECT} WHERE b.status = 'active' AND b.is_featured = TRUE GROUP BY b.id ORDER BY b.id DESC LIMIT 8`);
  const [trending] = await pool.execute(`${BOOK_SUMMARY_SELECT} WHERE b.status = 'active' AND b.is_trending = TRUE GROUP BY b.id ORDER BY b.avg_rating DESC LIMIT 8`);
  const [bestselling] = await pool.execute(`${BOOK_SUMMARY_SELECT} WHERE b.status = 'active' GROUP BY b.id ORDER BY b.sales_count DESC LIMIT 8`);
  const [newest] = await pool.execute(`${BOOK_SUMMARY_SELECT} WHERE b.status = 'active' GROUP BY b.id ORDER BY b.created_at DESC LIMIT 8`);
  const [offers] = await pool.execute(
    `${BOOK_SUMMARY_SELECT} WHERE b.status = 'active' AND be.discount_price IS NOT NULL AND be.discount_price < be.price GROUP BY b.id ORDER BY b.id DESC LIMIT 8`
  );

  return {
    categories,
    featured: featured.map(mapBookRow),
    trending: trending.map(mapBookRow),
    bestselling: bestselling.map(mapBookRow),
    newest: newest.map(mapBookRow),
    offers: offers.map(mapBookRow),
  };
}

export async function searchCatalog(query) {
  const pool = getPool();
  const page = Math.max(1, Number(query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(query.limit || 12)));
  const offset = (page - 1) * limit;

  const where = ["b.status = 'active'"];
  const params = [];

  if (query.q) {
    const like = `%${query.q.trim()}%`;
    where.push('(b.title LIKE ? OR b.author LIKE ? OR b.publisher LIKE ? OR be.isbn LIKE ?)');
    params.push(like, like, like, like);
  }
  if (query.category) {
    where.push('b.category_id = ?');
    params.push(Number(query.category));
  }
  if (query.publisher) {
    where.push('b.publisher LIKE ?');
    params.push(`%${query.publisher.trim()}%`);
  }
  if (query.minRating) {
    where.push('b.avg_rating >= ?');
    params.push(Number(query.minRating));
  }
  if (query.featured === 'true') {
    where.push('b.is_featured = TRUE');
  }
  if (query.onSale === 'true') {
    where.push('be.discount_price IS NOT NULL AND be.discount_price < be.price');
  }

  const having = [];
  const havingParams = [];
  if (query.minPrice) {
    having.push('min_price >= ?');
    havingParams.push(Number(query.minPrice));
  }
  if (query.maxPrice) {
    having.push('min_price <= ?');
    havingParams.push(Number(query.maxPrice));
  }

  const sortMap = {
    newest: 'b.created_at DESC',
    bestselling: 'b.sales_count DESC',
    rating: 'b.avg_rating DESC',
    price_asc: 'min_price ASC',
    price_desc: 'min_price DESC',
  };
  const orderBy = sortMap[query.sort] || 'b.created_at DESC';

  const whereSql = where.join(' AND ');
  const havingSql = having.length ? `HAVING ${having.join(' AND ')}` : '';

  const [rows] = await pool.execute(
    `${BOOK_SUMMARY_SELECT}
     WHERE ${whereSql}
     GROUP BY b.id
     ${havingSql}
     ORDER BY ${orderBy}
     LIMIT ${limit} OFFSET ${offset}`,
    [...params, ...havingParams]
  );

  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM (
       SELECT b.id, MIN(COALESCE(be.discount_price, be.price)) AS min_price
       FROM books b
       LEFT JOIN book_editions be ON be.book_id = b.id
       WHERE ${whereSql}
       GROUP BY b.id
       ${havingSql}
     ) AS t`,
    [...params, ...havingParams]
  );

  const total = Number(countRows[0]?.total || 0);
  return {
    books: rows.map(mapBookRow),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getBookDetails(bookId) {
  const pool = getPool();
  const [books] = await pool.execute(
    `SELECT b.*, c.name AS category_name
     FROM books b
     JOIN book_categories c ON c.id = b.category_id
     WHERE b.id = ? AND b.status = 'active'`,
    [bookId]
  );
  if (!books.length) {
    throw new AppError(404, 'Book not found', 'BOOK_NOT_FOUND');
  }
  const b = books[0];

  const [editions] = await pool.execute(
    `SELECT be.id, be.format, be.isbn, be.sku, be.price, be.discount_price AS discountPrice,
            be.tax_rate AS taxRate, be.max_per_order AS maxPerOrder,
            COALESCE(inv.available_qty, 0) AS availableQty
     FROM book_editions be
     LEFT JOIN inventory inv ON inv.edition_id = be.id
     WHERE be.book_id = ?
     ORDER BY be.id ASC`,
    [bookId]
  );

  // Only expose publisher/admin-approved preview pages
  const [previews] = await pool.execute(
    `SELECT id, page_type AS pageType, page_order AS pageOrder, mime_type AS mimeType
     FROM book_previews
     WHERE book_id = ? AND is_approved = TRUE
     ORDER BY FIELD(page_type, 'cover', 'toc', 'sample'), page_order ASC`,
    [bookId]
  );

  const [reviews] = await pool.execute(
    `SELECT r.id, r.rating, r.comment, r.created_at AS createdAt, u.full_name AS reviewerName
     FROM reviews r
     JOIN users u ON u.id = r.user_id
     WHERE r.book_id = ? AND r.moderation_status = 'approved'
     ORDER BY r.created_at DESC`,
    [bookId]
  );

  const [photos] = await pool.execute(
    `SELECT id, image_url AS imageUrl, caption, sort_order AS sortOrder
     FROM book_images
     WHERE book_id = ?
     ORDER BY sort_order ASC, id ASC`,
    [bookId]
  );

  return {
    id: b.id,
    categoryId: b.category_id,
    categoryName: b.category_name,
    title: b.title,
    slug: b.slug,
    author: b.author,
    publisher: b.publisher,
    description: b.description,
    language: b.language,
    pages: b.pages,
    publicationDate: b.publication_date,
    coverUrl: b.cover_url,
    photos,
    avgRating: Number(b.avg_rating || 0),
    reviewCount: b.review_count || 0,
    editions,
    previews,
    reviews,
  };
}

export async function createVerifiedReview({ userId, bookId, rating, comment }) {
  return withTransaction(async (conn) => {
    // Verified purchase check (SRS Section 4.1.4)
    const [purchases] = await conn.execute(
      `SELECT oi.id AS orderItemId
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.user_id = ? AND oi.book_id = ? AND o.order_status NOT IN ('Cancelled', 'Refunded')
       ORDER BY oi.id DESC LIMIT 1`,
      [userId, bookId]
    );

    if (!purchases.length) {
      throw new AppError(403, 'Only verified buyers of this book can post a review.', 'VERIFIED_PURCHASE_REQUIRED');
    }

    await conn.execute(
      `INSERT INTO reviews (user_id, book_id, order_item_id, rating, comment, moderation_status)
       VALUES (?, ?, ?, ?, ?, 'approved')
       ON DUPLICATE KEY UPDATE rating = VALUES(rating), comment = VALUES(comment)`,
      [userId, bookId, purchases[0].orderItemId, rating, comment.trim()]
    );

    const [agg] = await conn.execute(
      `SELECT AVG(rating) AS avgRating, COUNT(*) AS cnt
       FROM reviews
       WHERE book_id = ? AND moderation_status = 'approved'`,
      [bookId]
    );

    await conn.execute('UPDATE books SET avg_rating = ?, review_count = ? WHERE id = ?', [
      Number(agg[0].avgRating || 0).toFixed(2),
      agg[0].cnt,
      bookId,
    ]);
  });
}
