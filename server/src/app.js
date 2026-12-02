import path from 'path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { apiRateLimiter } from './middleware/rateLimiters.js';
import { csrfOriginCheck } from './middleware/csrfOriginCheck.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

import authRoutes from './modules/auth/auth.routes.js';
import otpRoutes from './modules/otp/otp.routes.js';
import usersRoutes from './modules/users/users.routes.js';
import booksRoutes from './modules/books/books.routes.js';
import cartRoutes from './modules/cart/cart.routes.js';
import wishlistRoutes from './modules/wishlist/wishlist.routes.js';
import ordersRoutes from './modules/orders/orders.routes.js';
import paymentsRoutes from './modules/payments/payments.routes.js';
import shipmentsRoutes from './modules/shipments/shipments.routes.js';
import developersRoutes from './modules/developers/developers.routes.js';
import adminRoutes from './modules/admin/admin.routes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        directives: {
          ...helmet.contentSecurityPolicy.getDefaultDirectives(),
          'script-src': ["'self'", 'https://accounts.google.com'],
          'frame-src': ["'self'", 'https://accounts.google.com'],
          'connect-src': ["'self'", 'https://accounts.google.com'],
        },
      },
    })
  );
  app.use(
    cors({
      origin: env.clientUrl,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use('/api', apiRateLimiter);
  app.use('/api', csrfOriginCheck);

  // Publicly serve only uploaded cover images (never raw preview files)
  app.use('/uploads/covers', express.static(path.join(env.upload.dir, 'covers')));

  app.get('/api/v1/health', (_req, res) => {
    res.json({ success: true, service: 'librohub-api', status: 'ok' });
  });

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/otp', otpRoutes);
  app.use('/api/v1/users', usersRoutes);
  app.use('/api/v1/books', booksRoutes);
  app.use('/api/v1/cart', cartRoutes);
  app.use('/api/v1/wishlist', wishlistRoutes);
  app.use('/api/v1/orders', ordersRoutes);
  app.use('/api/v1/payments', paymentsRoutes);
  app.use('/api/v1/shipments', shipmentsRoutes);
  app.use('/api/v1/developers', developersRoutes);
  app.use('/api/v1/admin', adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
