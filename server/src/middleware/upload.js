import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { generateRandomToken } from '../utils/crypto.js';

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, _file, cb) => {
    const sub = req.uploadSubdir || 'misc';
    const target = path.join(env.upload.dir, sub);
    ensureDir(target);
    cb(null, target);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, '');
    cb(null, `${Date.now()}-${generateRandomToken(8)}${ext}`);
  },
});

export const uploadMiddleware = multer({
  storage,
  limits: { fileSize: env.upload.maxSizeMb * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIMES.has(file.mimetype)) {
      return cb(new AppError(400, 'Only JPEG, PNG, WEBP, or PDF files are allowed', 'INVALID_FILE_TYPE'));
    }
    return cb(null, true);
  },
});

/**
 * Magic-byte verification to prevent MIME/extension spoofing.
 */
export function verifyFileMagicBytes(filePath, declaredMime) {
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.alloc(12);
    fs.readSync(fd, buf, 0, 12, 0);
    if (declaredMime === 'image/jpeg') {
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    }
    if (declaredMime === 'image/png') {
      return buf.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    }
    if (declaredMime === 'image/webp') {
      return buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
    }
    if (declaredMime === 'application/pdf') {
      return buf.subarray(0, 4).toString('ascii') === '%PDF';
    }
    return false;
  } finally {
    fs.closeSync(fd);
  }
}
