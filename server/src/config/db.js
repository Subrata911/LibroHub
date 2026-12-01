import mysql from 'mysql2/promise';
import { env } from './env.js';

let activePool = null;

export function createDbPool() {
  return mysql.createPool({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    database: env.db.database,
    waitForConnections: true,
    connectionLimit: env.db.connectionLimit,
    namedPlaceholders: false,
    multipleStatements: false,
  });
}

export function getPool() {
  if (!activePool) {
    activePool = createDbPool();
  }
  return activePool;
}

/**
 * Allows automated tests to inject an isolated test pool or double.
 */
export function setPool(customPool) {
  activePool = customPool;
}

export async function withTransaction(fn) {
  const pool = getPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}
