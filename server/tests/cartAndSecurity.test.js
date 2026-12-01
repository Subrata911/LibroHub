import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { computeCartSummary } from '../src/modules/cart/cart.service.js';
import { constantTimeEqual, generateNumericOtp, sha256 } from '../src/utils/crypto.js';
import { verifyFileMagicBytes } from '../src/middleware/upload.js';
import { csrfOriginCheck } from '../src/middleware/csrfOriginCheck.js';

test('computeCartSummary calculates subtotal, discounts, taxes, free shipping threshold, and grand total', () => {
  const summary = computeCartSummary([
    { price: 500, discountPrice: 400, taxRate: 5, quantity: 1 },
    { price: 200, discountPrice: null, taxRate: 10, quantity: 1 },
  ]);

  assert.equal(summary.subtotal, 700);
  assert.equal(summary.discountTotal, 100);
  // net = 600 (>= 499 so free shipping), tax = 400*0.05 (20) + 200*0.10 (20) = 40
  assert.equal(summary.taxTotal, 40);
  assert.equal(summary.shippingFee, 0);
  assert.equal(summary.grandTotal, 640);
  assert.equal(summary.itemCount, 2);
});

test('computeCartSummary adds shipping fee when net subtotal is under 499', () => {
  const summary = computeCartSummary([{ price: 300, discountPrice: null, taxRate: 0, quantity: 1 }]);
  assert.equal(summary.shippingFee, 49);
  assert.equal(summary.grandTotal, 349);
});

test('crypto helpers generate 6-digit OTPs and compare hashes in constant time', () => {
  const otp = generateNumericOtp(6);
  assert.match(otp, /^\d{6}$/);
  const h1 = sha256(otp);
  const h2 = sha256(otp);
  const h3 = sha256('000000');
  assert.equal(constantTimeEqual(h1, h2), true);
  assert.equal(constantTimeEqual(h1, h3), false);
});

test('verifyFileMagicBytes accepts valid PNG/PDF and rejects spoofed files', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'librohub-test-'));
  const validPng = path.join(tmpDir, 'valid.png');
  const spoofedPng = path.join(tmpDir, 'spoof.png');
  const validPdf = path.join(tmpDir, 'valid.pdf');

  fs.writeFileSync(validPng, Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]));
  fs.writeFileSync(spoofedPng, Buffer.from('not-a-real-png-script'));
  fs.writeFileSync(validPdf, Buffer.from('%PDF-1.7\n...'));

  assert.equal(verifyFileMagicBytes(validPng, 'image/png'), true);
  assert.equal(verifyFileMagicBytes(spoofedPng, 'image/png'), false);
  assert.equal(verifyFileMagicBytes(validPdf, 'application/pdf'), true);

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('csrfOriginCheck blocks mutating requests from untrusted Origin headers', () => {
  let errCaught = null;
  csrfOriginCheck(
    { method: 'POST', headers: { origin: 'https://evil-attacker.example' } },
    {},
    (err) => {
      errCaught = err || null;
    }
  );
  assert.equal(errCaught?.statusCode, 403);
  assert.equal(errCaught?.code, 'CSRF_ORIGIN_MISMATCH');

  let allowedErr = 'unset';
  csrfOriginCheck(
    { method: 'POST', headers: { origin: 'http://localhost:5173' } },
    {},
    (err) => {
      allowedErr = err || null;
    }
  );
  assert.equal(allowedErr, null);
});
