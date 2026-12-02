const path = require('path');

const root = path.join(__dirname, '..');
const dataDir = path.resolve(process.env.SITECRAFT_DATA_DIR || path.join(root, 'data'));

module.exports = {
  port: Number(process.env.PORT) || 3000,
  // Which storage adapter to use (see src/storage/index.js).
  storage: process.env.SITECRAFT_STORAGE || 'file',
  dataDir,
  projectsDir: path.join(dataDir, 'projects'),
  uploadsDir: path.join(dataDir, 'uploads'),
  exportsDir: path.resolve(process.env.SITECRAFT_EXPORTS_DIR || path.join(root, 'exports')),
  jsonLimit: process.env.SITECRAFT_JSON_LIMIT || '25mb',
  maxUploadBytes: 10 * 1024 * 1024
};
