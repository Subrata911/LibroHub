import { env } from '../config/env.js';

export const logger = {
  info(message, meta = {}) {
    console.log(JSON.stringify({ level: 'info', time: new Date().toISOString(), message, ...meta }));
  },
  warn(message, meta = {}) {
    console.warn(JSON.stringify({ level: 'warn', time: new Date().toISOString(), message, ...meta }));
  },
  error(message, meta = {}) {
    console.error(JSON.stringify({ level: 'error', time: new Date().toISOString(), message, ...meta }));
  },
  devOnly(message) {
    if (env.nodeEnv !== 'production') {
      console.log(`[DEV] ${message}`);
    }
  },
};
