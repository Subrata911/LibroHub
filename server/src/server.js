import { env } from './config/env.js';
import { createApp } from './app.js';
import { logger } from './utils/logger.js';

const app = createApp();

const server = app.listen(env.port, () => {
  logger.info(`LibroHub API server listening on port ${env.port}`, { env: env.nodeEnv });
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    logger.error(`Port ${env.port} is already in use. Set a free PORT in .env.`, { port: env.port });
    process.exit(1);
  }
  logger.error('Server failed to start', { error: err.message });
  process.exit(1);
});
