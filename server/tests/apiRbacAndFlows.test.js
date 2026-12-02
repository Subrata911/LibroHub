import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { PassThrough, Readable } from 'node:stream';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';

import { createApp } from '../src/app.js';
import { setPool } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { sha256 } from '../src/utils/crypto.js';

function createMockDb(state) {
  const conn = {
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
    async execute(sql, params = []) {
      return handleQuery(sql, params, state);
    },
  };

  return {
    async execute(sql, params = []) {
      return handleQuery(sql, params, state);
    },
    async getConnection() {
      return conn;
    },
  };
}

async function handleQuery(sql, params, state) {
  const s = sql.replace(/\s+/g, ' ').trim();

  if (s.startsWith('SELECT u.id, u.full_name, u.email, u.phone, u.is_verified, u.status, r.name AS role') && s.includes('WHERE u.id = ?')) {
    const user = state.users.find((u) => u.id === params[0]);
    return [user ? [user] : []];
  }
  if (s.startsWith('SELECT DISTINCT p.code FROM permissions p')) {
    return [[{ code: 'books:manage' }]];
  }
  if (s.includes('FROM users u JOIN roles r ON r.id = u.role_id WHERE LOWER(u.email) = ? OR u.phone = ?')) {
    const user = state.users.find((u) => u.email.toLowerCase() === params[0] || u.phone === params[1]);
    return [user ? [user] : []];
  }
  if (s.includes('FROM users u JOIN roles r ON r.id = u.role_id WHERE LOWER(u.email) = ? LIMIT 1')) {
    const user = state.users.find((u) => u.email.toLowerCase() === params[0]);
    return [user ? [user] : []];
  }
  if (s.includes('FROM otp_verifications') && s.includes('FOR UPDATE')) {
    const otpRec = state.otps
      .filter((o) => o.user_id === params[0] && o.channel === params[1] && o.purpose === params[2] && o.used_at === null)
      .sort((a, b) => b.id - a.id)[0];
    return [otpRec ? [otpRec] : []];
  }
  if (s.startsWith('UPDATE otp_verifications SET attempts = ?')) {
    const rec = state.otps.find((o) => o.id === params[2]);
    if (rec) {
      rec.attempts = params[0];
      if (params[1] >= rec.max_attempts) rec.used_at = new Date();
    }
    return [{ affectedRows: 1 }];
  }
  if (s.startsWith('UPDATE otp_verifications SET used_at = NOW() WHERE id = ?')) {
    const rec = state.otps.find((o) => o.id === params[0]);
    if (rec) rec.used_at = new Date();
    return [{ affectedRows: 1 }];
  }
  if (s.startsWith('SELECT file_path AS filePath, mime_type AS mimeType, is_approved AS isApproved FROM book_previews')) {
    const p = state.previews.find((pr) => pr.id === params[0]);
    return [p ? [p] : []];
  }
  if (s.startsWith('SELECT COUNT(*) AS cnt FROM users WHERE role_id = ?')) {
    return [[{ cnt: state.users.filter((u) => u.role_id === params[0]).length }]];
  }
  if (s.startsWith('SELECT COUNT(*) AS cnt FROM users WHERE role_id IN')) {
    return [[{ cnt: state.users.filter((u) => params.includes(u.role_id)).length }]];
  }
  if (s.startsWith("SELECT COUNT(*) AS cnt FROM books WHERE status = 'active'")) {
    return [[{ cnt: 4 }]];
  }
  if (s.startsWith('SELECT COUNT(*) AS totalOrders')) {
    return [[{ totalOrders: 2, pendingOrders: 1, completedOrders: 1, totalSales: 1200 }]];
  }
  if (s.includes('FROM admin_audit_logs l')) {
    return [state.auditLogs];
  }
  if (s.startsWith('SELECT id, role_id AS roleId FROM users WHERE id = ? FOR UPDATE')) {
    const u = state.users.find((x) => x.id === params[0]);
    return [u ? [{ id: u.id, roleId: u.role_id }] : []];
  }
  if (s.startsWith('SELECT id, role_id AS roleId, password_hash AS passwordHash, status FROM users WHERE id = ? FOR UPDATE')) {
    const u = state.users.find((x) => x.id === params[0]);
    return [u ? [{ id: u.id, roleId: u.role_id, passwordHash: u.password_hash, status: u.status }] : []];
  }
  if (s.startsWith('SELECT id, role_id AS roleId, status FROM users WHERE id = ? FOR UPDATE')) {
    const u = state.users.find((x) => x.id === params[0]);
    return [u ? [{ id: u.id, roleId: u.role_id, status: u.status }] : []];
  }
  if (s.startsWith('UPDATE users SET role_id = ? WHERE id = ?')) {
    const u = state.users.find((x) => x.id === params[1]);
    if (u) {
      u.role_id = params[0];
      u.role = params[0] === 3 ? 'admin_developer' : params[0] === 2 ? 'developer' : 'customer';
    }
    return [{ affectedRows: 1 }];
  }
  if (s.startsWith('SELECT COUNT(*) AS cnt FROM users WHERE role_id = ? AND status = "active"')) {
    return [[{ cnt: state.users.filter((u) => u.role_id === params[0] && u.status === 'active').length }]];
  }
  if (s.startsWith('INSERT INTO admin_audit_logs')) {
    state.auditLogs.push({
      id: state.auditLogs.length + 1,
      actor_id: params[0],
      action_type: params[1],
      target_user_id: params[2],
    });
    return [{ insertId: state.auditLogs.length }];
  }

  return [[]];
}

/**
 * Invokes the Express app in-memory without opening TCP sockets.
 */
function invokeApp(app, { method = 'GET', url, headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const rawBody = body ? JSON.stringify(body) : null;
    const req = new Readable({
      read() {
        if (rawBody) this.push(rawBody);
        this.push(null);
      },
    });

    req.method = method;
    req.url = url;
    req.originalUrl = url;
    req.headers = {
      host: 'localhost:5000',
      ...(rawBody ? { 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(rawBody)) } : {}),
      ...Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])),
    };
    const mockSocket = new PassThrough();
    mockSocket.remoteAddress = '127.0.0.1';
    req.socket = mockSocket;
    req.connection = mockSocket;

    const res = new EventEmitter();
    res.statusCode = 200;
    const resHeaders = {};
    const chunks = [];

    res.setHeader = (k, v) => {
      resHeaders[k.toLowerCase()] = v;
    };
    res.getHeader = (k) => resHeaders[k.toLowerCase()];
    res.removeHeader = (k) => {
      delete resHeaders[k.toLowerCase()];
    };
    res.getHeaders = () => resHeaders;
    res.writeHead = (code, hdrs) => {
      res.statusCode = code;
      if (hdrs) Object.entries(hdrs).forEach(([k, v]) => res.setHeader(k, v));
      return res;
    };
    res.write = (chunk) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      return true;
    };
    res.end = (chunk) => {
      if (chunk) res.write(chunk);
      const text = Buffer.concat(chunks).toString('utf8');
      let json = null;
      try {
        json = JSON.parse(text);
      } catch {
        // non-JSON response
      }
      resolve({ status: res.statusCode, headers: resHeaders, text, json });
    };

    app.handle(req, res, reject);
  });
}

function makeToken(userId, role) {
  return jwt.sign({ sub: userId, role }, env.jwt.accessSecret, { expiresIn: '15m' });
}

test('API RBAC, OTP security, Preview protection, and Admin Ownership Transfer integration tests', async (t) => {
  const adminPassHash = await bcrypt.hash('AdminPass123!', 4);
  const state = {
    users: [
      { id: 1, role_id: 1, role: 'customer', full_name: 'Cust User', email: 'cust@gmail.com', phone: '+911111111111', is_verified: true, status: 'active' },
      { id: 2, role_id: 2, role: 'developer', full_name: 'Dev User', email: 'dev@gmail.com', phone: '+912222222222', is_verified: true, status: 'active' },
      { id: 3, role_id: 3, role: 'admin_developer', full_name: 'Admin One', email: 'admin1@example.com', phone: '+913333333333', password_hash: adminPassHash, is_verified: true, status: 'active' },
    ],
    otps: [
      {
        id: 10,
        user_id: 1,
        channel: 'email',
        purpose: 'register',
        otp_hash: sha256('1:register:654321'),
        attempts: 0,
        max_attempts: 2,
        expires_at: new Date(Date.now() + 600000),
        used_at: null,
      },
      {
        id: 11,
        user_id: 1,
        channel: 'email',
        purpose: 'login',
        otp_hash: sha256('1:login:246810'),
        attempts: 0,
        max_attempts: 5,
        expires_at: new Date(Date.now() + 600000),
        used_at: null,
      },
    ],
    previews: [{ id: 1, filePath: '/tmp/unapproved.pdf', mimeType: 'application/pdf', isApproved: 0 }],
    auditLogs: [],
  };

  setPool(createMockDb(state));
  const app = createApp();

  await t.test('Auth providers endpoint reports status and Google endpoint rejects unconfigured setup', async () => {
    const prov = await invokeApp(app, { url: '/api/v1/auth/providers' });
    assert.equal(prov.status, 200);
    assert.equal(typeof prov.json.smtpConfigured, 'boolean');

    const gRes = await invokeApp(app, {
      method: 'POST',
      url: '/api/v1/auth/google',
      body: { credential: 'dummy.google.id_token_value_over_20_chars' },
    });
    assert.equal(gRes.status, 503);
  });

  await t.test('Health check responds 200', async () => {
    const res = await invokeApp(app, { url: '/api/v1/health' });
    assert.equal(res.status, 200);
    assert.equal(res.json.status, 'ok');
  });

  await t.test('Register rejects mismatched passwords with 400', async () => {
    const res = await invokeApp(app, {
      method: 'POST',
      url: '/api/v1/auth/register',
      body: {
        fullName: 'Test User',
        email: 'test@gmail.com',
        phone: '+919999999999',
        password: 'Password1',
        confirmPassword: 'Password2',
      },
    });
    assert.equal(res.status, 400);
  });

  await t.test('RBAC blocks unauthenticated, customer, and normal developer from /admin/overview', async () => {
    const unauth = await invokeApp(app, { url: '/api/v1/admin/overview' });
    assert.equal(unauth.status, 401);

    const cust = await invokeApp(app, {
      url: '/api/v1/admin/overview',
      headers: { Authorization: `Bearer ${makeToken(1, 'customer')}` },
    });
    assert.equal(cust.status, 403);

    const dev = await invokeApp(app, {
      url: '/api/v1/admin/overview',
      headers: { Authorization: `Bearer ${makeToken(2, 'developer')}` },
    });
    assert.equal(dev.status, 403);

    const admin = await invokeApp(app, {
      url: '/api/v1/admin/overview',
      headers: { Authorization: `Bearer ${makeToken(3, 'admin_developer')}` },
    });
    assert.equal(admin.status, 200);
  });

  await t.test('Admin Developer cannot be removed even via admin endpoint', async () => {
    const res = await invokeApp(app, {
      method: 'DELETE',
      url: '/api/v1/admin/developers/3',
      headers: { Authorization: `Bearer ${makeToken(3, 'admin_developer')}` },
    });
    assert.equal(res.status, 403);
  });

  await t.test('Unapproved book preview pages cannot be accessed', async () => {
    const res = await invokeApp(app, { url: '/api/v1/books/previews/1/file' });
    assert.equal(res.status, 404);
  });

  await t.test('OTP locks after max attempts and blocks brute force', async () => {
    const bad1 = await invokeApp(app, {
      method: 'POST',
      url: '/api/v1/otp/verify',
      body: { identifier: 'cust@gmail.com', otp: '111111', purpose: 'register' },
    });
    assert.equal(bad1.status, 400);

    const bad2 = await invokeApp(app, {
      method: 'POST',
      url: '/api/v1/otp/verify',
      body: { identifier: 'cust@gmail.com', otp: '111111', purpose: 'register' },
    });
    assert.equal(bad2.status, 400);

    const afterMax = await invokeApp(app, {
      method: 'POST',
      url: '/api/v1/otp/verify',
      body: { identifier: 'cust@gmail.com', otp: '654321', purpose: 'register' },
    });
    assert.equal(afterMax.status, 400);
  });

  await t.test('Gmail OTP login verifies single-use OTP and issues auth session', async () => {
    const res = await invokeApp(app, {
      method: 'POST',
      url: '/api/v1/auth/login-otp/verify',
      body: { email: 'cust@gmail.com', otp: '246810' },
    });
    assert.equal(res.status, 200);
    assert.equal(res.json.user.email, 'cust@gmail.com');

    // Reusing the same login OTP must fail (single-use)
    const reuse = await invokeApp(app, {
      method: 'POST',
      url: '/api/v1/auth/login-otp/verify',
      body: { email: 'cust@gmail.com', otp: '246810' },
    });
    assert.equal(reuse.status, 400);
  });

  await t.test('Admin ownership transfer requires re-auth + confirmation and atomically swaps roles', async () => {
    const badPass = await invokeApp(app, {
      method: 'POST',
      url: '/api/v1/admin/transfer-ownership',
      headers: { Authorization: `Bearer ${makeToken(3, 'admin_developer')}` },
      body: {
        targetUserId: 2,
        currentPassword: 'WrongPassword',
        confirmationPhrase: 'TRANSFER ADMIN OWNERSHIP',
      },
    });
    assert.equal(badPass.status, 401);

    const ok = await invokeApp(app, {
      method: 'POST',
      url: '/api/v1/admin/transfer-ownership',
      headers: { Authorization: `Bearer ${makeToken(3, 'admin_developer')}` },
      body: {
        targetUserId: 2,
        currentPassword: 'AdminPass123!',
        confirmationPhrase: 'TRANSFER ADMIN OWNERSHIP',
      },
    });
    assert.equal(ok.status, 200);

    const newAdmin = state.users.find((u) => u.id === 2);
    const oldAdmin = state.users.find((u) => u.id === 3);
    assert.equal(newAdmin.role, 'admin_developer');
    assert.equal(oldAdmin.role, 'developer');
    assert.equal(state.auditLogs.some((l) => l.action_type === 'ADMIN_OWNERSHIP_TRANSFERRED'), true);
  });
});
