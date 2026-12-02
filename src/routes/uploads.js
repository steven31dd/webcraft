/*
 * Image uploads. The editor sends { name, data } where data is a base64
 * data: URL. Files are stored under data/uploads with a random name.
 * SVG is intentionally not accepted: it can carry scripts.
 */
const express = require('express');
const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const config = require('../config');
const { asyncRoute, httpError } = require('../utils/http');

const TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/avif': 'avif' };

const router = express.Router();

router.post('/', asyncRoute(async (req, res) => {
  const { data, name } = req.body || {};
  const match = /^data:([\w/+.-]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(String(data || ''));
  if (!match) throw httpError(400, 'Send the image as a base64 data URL.');
  const ext = TYPES[match[1]];
  if (!ext) throw httpError(415, 'Only PNG, JPEG, GIF, WebP and AVIF images are supported.');
  const bytes = Buffer.from(match[2], 'base64');
  if (bytes.length > config.maxUploadBytes) throw httpError(413, 'Images must be 10 MB or smaller.');

  const base = String(name || 'image').replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30) || 'image';
  const fileName = `${base}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
  await fs.mkdir(config.uploadsDir, { recursive: true });
  await fs.writeFile(path.join(config.uploadsDir, fileName), bytes);
  res.status(201).json({ url: `/uploads/${fileName}` });
}));

module.exports = router;
