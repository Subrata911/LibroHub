import fs from 'fs';
import path from 'path';
import { Router } from 'express';
import { z } from 'zod';
import { getPool, withTransaction } from '../../config/db.js';
import { authenticate, requirePermission, requireRole } from '../../middleware/auth.js';
import { ROLES } from '../../constants/roles.js';
import { validateBody } from '../../middleware/validate.js';
import { uploadMiddleware, verifyFileMagicBytes } from '../../middleware/upload.js';
import { AppError } from '../../utils/AppError.js';
import { generateRandomToken } from '../../utils/crypto.js';
import { createVerifiedReview, getBookDetails, getHomeCatalog, searchCatalog } from './books.service.js';

const router = Router();

router.get('/home', async (_req, res, next) => {
  try {
    const data = await getHomeCatalog();
    res.json({ success: true, ...data });
  } catch (err) {
    next(err);
  }
});

router.get('/categories', async (_req, res, next) => {
  try {
    const pool = getPool();
    const [categories] = await pool.execute('SELECT id, name, slug, parent_id AS parentId FROM book_categories ORDER BY name ASC');
    res.json({ success: true, categories });
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const data = await searchCatalog(req.query);
    res.json({ success: true, ...data });
  } catch (err) {
    next(err);
  }
});

// Stream ONLY approved preview files securely
router.get('/previews/:previewId/file', async (req, res, next) => {
  try {
    const pool = getPool();
    const [rows] = await pool.execute(
      'SELECT file_path AS filePath, mime_type AS mimeType, is_approved AS isApproved FROM book_previews WHERE id = ?',
      [Number(req.params.previewId)]
    );
    if (!rows.length || !rows[0].isApproved) {
      throw new AppError(404, 'Approved preview page not found', 'PREVIEW_NOT_FOUND');
    }
    const absPath = path.resolve(rows[0].filePath);
    if (!fs.existsSync(absPath)) {
      throw new AppError(404, 'Preview file missing from storage', 'FILE_NOT_FOUND');
    }
    res.setHeader('Content-Type', rows[0].mimeType);
    res.setHeader('Content-Disposition', 'inline');
    fs.createReadStream(absPath).pipe(res);
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const book = await getBookDetails(Number(req.params.id));
    res.json({ success: true, book });
  } catch (err) {
    next(err);
  }
});

const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().min(4).max(2000),
});

router.post('/:id/reviews', authenticate, validateBody(reviewSchema), async (req, res, next) => {
  try {
    await createVerifiedReview({
      userId: req.user.id,
      bookId: Number(req.params.id),
      rating: req.body.rating,
      comment: req.body.comment,
    });
    res.status(201).json({ success: true, message: 'Review saved' });
  } catch (err) {
    next(err);
  }
});

// Admin or permitted Developer endpoints
const categorySchema = z.object({ name: z.string().min(2).max(100) });

router.post('/categories', authenticate, requirePermission('books:manage'), validateBody(categorySchema), async (req, res, next) => {
  try {
    const pool = getPool();
    const slug = req.body.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const [result] = await pool.execute('INSERT INTO book_categories (name, slug) VALUES (?, ?)', [
      req.body.name.trim(),
      slug,
    ]);
    res.status(201).json({ success: true, id: result.insertId });
  } catch (err) {
    next(err);
  }
});

const createBookSchema = z.object({
  title: z.string().min(2).max(255),
  author: z.string().min(2).max(180),
  publisher: z.string().min(2).max(180),
  categoryId: z.number().int().positive(),
  description: z.string().min(10),
  language: z.string().default('English'),
  pages: z.number().int().positive().optional(),
  format: z.enum(['paperback', 'hardcover', 'ebook']).default('paperback'),
  isbn: z.string().max(32).optional(),
  sku: z.string().max(64).optional(),
  price: z.number().positive(),
  discountPrice: z.number().positive().nullable().optional(),
  stockQty: z.number().int().min(0),
  isFeatured: z.boolean().optional().default(false),
});

router.post('/', authenticate, requirePermission('books:manage'), validateBody(createBookSchema), async (req, res, next) => {
  try {
    const d = req.body;
    const suffix = `${Date.now().toString(36).toUpperCase()}-${generateRandomToken(2).toUpperCase()}`;
    const isbn = d.isbn?.trim() || `LH-${suffix}`;
    const sku = d.sku?.trim() || `SKU-${suffix}`;
    const slug = `${d.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60)}-${Date.now().toString(36)}`;
    const bookId = await withTransaction(async (conn) => {
      const [bookRes] = await conn.execute(
        `INSERT INTO books (category_id, title, slug, author, publisher, description, language, pages, is_featured, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [d.categoryId, d.title, slug, d.author, d.publisher, d.description, d.language, d.pages || null, d.isFeatured, req.user.id]
      );
      const bId = bookRes.insertId;
      const [edRes] = await conn.execute(
        `INSERT INTO book_editions (book_id, format, isbn, sku, price, discount_price)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [bId, d.format, isbn, sku, d.price, d.discountPrice || null]
      );
      await conn.execute('INSERT INTO inventory (edition_id, available_qty) VALUES (?, ?)', [edRes.insertId, d.stockQty]);
      return bId;
    });
    res.status(201).json({ success: true, bookId });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/:id/cover',
  authenticate,
  requirePermission('books:manage'),
  (req, _res, next) => {
    req.uploadSubdir = 'covers';
    next();
  },
  uploadMiddleware.single('cover'),
  async (req, res, next) => {
    try {
      if (!req.file) throw new AppError(400, 'Cover file is required', 'FILE_REQUIRED');
      if (!verifyFileMagicBytes(req.file.path, req.file.mimetype) || req.file.mimetype === 'application/pdf') {
        fs.unlinkSync(req.file.path);
        throw new AppError(400, 'Invalid image file signature', 'INVALID_FILE_SIGNATURE');
      }
      const coverUrl = `/uploads/covers/${req.file.filename}`;
      const pool = getPool();
      await pool.execute('UPDATE books SET cover_url = ? WHERE id = ?', [coverUrl, Number(req.params.id)]);
      res.json({ success: true, coverUrl });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/photos',
  authenticate,
  requirePermission('books:manage'),
  (req, _res, next) => {
    req.uploadSubdir = 'covers';
    next();
  },
  uploadMiddleware.array('photos', 6),
  async (req, res, next) => {
    try {
      const files = req.files || [];
      if (!files.length) throw new AppError(400, 'At least one photo file is required', 'FILE_REQUIRED');

      for (const file of files) {
        if (!verifyFileMagicBytes(file.path, file.mimetype) || file.mimetype === 'application/pdf') {
          files.forEach((f) => fs.existsSync(f.path) && fs.unlinkSync(f.path));
          throw new AppError(400, 'Only valid JPEG, PNG, or WEBP images are allowed', 'INVALID_FILE_SIGNATURE');
        }
      }

      const bookId = Number(req.params.id);
      const uploaded = await withTransaction(async (conn) => {
        const [[book]] = await conn.execute('SELECT id, cover_url AS coverUrl FROM books WHERE id = ?', [bookId]);
        if (!book) throw new AppError(404, 'Book not found', 'BOOK_NOT_FOUND');

        const [[orderRow]] = await conn.execute(
          'SELECT COALESCE(MAX(sort_order), 0) AS maxOrder FROM book_images WHERE book_id = ?',
          [bookId]
        );
        let sortOrder = Number(orderRow.maxOrder || 0);
        const results = [];

        for (const file of files) {
          sortOrder += 1;
          const imageUrl = `/uploads/covers/${file.filename}`;
          const [ins] = await conn.execute(
            'INSERT INTO book_images (book_id, image_url, sort_order, created_by) VALUES (?, ?, ?, ?)',
            [bookId, imageUrl, sortOrder, req.user.id]
          );
          results.push({ id: ins.insertId, imageUrl, sortOrder });
        }

        // If the book didn't have a cover photo yet, use the first uploaded photo
        if (!book.coverUrl && results.length > 0) {
          await conn.execute('UPDATE books SET cover_url = ? WHERE id = ?', [results[0].imageUrl, bookId]);
        }
        return results;
      });

      res.status(201).json({ success: true, photos: uploaded });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/:id/photos/:photoId', authenticate, requirePermission('books:manage'), async (req, res, next) => {
  try {
    const pool = getPool();
    await pool.execute('DELETE FROM book_images WHERE id = ? AND book_id = ?', [
      Number(req.params.photoId),
      Number(req.params.id),
    ]);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/:id/previews',
  authenticate,
  requirePermission('previews:upload'),
  (req, _res, next) => {
    req.uploadSubdir = 'previews';
    next();
  },
  uploadMiddleware.single('preview'),
  async (req, res, next) => {
    try {
      if (!req.file) throw new AppError(400, 'Preview file is required', 'FILE_REQUIRED');
      if (!verifyFileMagicBytes(req.file.path, req.file.mimetype)) {
        fs.unlinkSync(req.file.path);
        throw new AppError(400, 'File content does not match declared MIME type', 'INVALID_FILE_SIGNATURE');
      }
      const pageType = ['cover', 'toc', 'sample'].includes(req.body.pageType) ? req.body.pageType : 'sample';
      const pageOrder = Number(req.body.pageOrder || 1);
      const isApproved = req.user.role === 'admin_developer';
      const pool = getPool();
      const [result] = await pool.execute(
        `INSERT INTO book_previews (book_id, page_type, page_order, file_path, mime_type, is_approved, approved_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [Number(req.params.id), pageType, pageOrder, req.file.path, req.file.mimetype, isApproved, isApproved ? req.user.id : null]
      );
      res.status(201).json({ success: true, previewId: result.insertId, isApproved });
    } catch (err) {
      next(err);
    }
  }
);

router.patch('/previews/:previewId/approve', authenticate, requireRole(ROLES.ADMIN_DEVELOPER), async (req, res, next) => {
  try {
    const pool = getPool();
    await pool.execute('UPDATE book_previews SET is_approved = TRUE, approved_by = ? WHERE id = ?', [
      req.user.id,
      Number(req.params.previewId),
    ]);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', authenticate, requirePermission('books:manage'), async (req, res, next) => {
  try {
    const pool = getPool();
    await pool.execute("UPDATE books SET status = 'archived' WHERE id = ?", [Number(req.params.id)]);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

export default router;
