/*
 * SiteCraft server
 * ----------------
 *  - serves the visual editor (public/)
 *  - stores projects through a pluggable storage adapter (src/storage)
 *  - accepts image uploads
 *  - exports sites as plain HTML/CSS/JS folders that are ready to deploy
 */
const path = require('path');
const express = require('express');

const config = require('./src/config');
const createStore = require('./src/storage');
const projectsRouter = require('./src/routes/projects');
const uploadsRouter = require('./src/routes/uploads');

function createApp(store) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: config.jsonLimit }));

  // Make the store available to every route (swap it for a database adapter later).
  app.locals.store = store;

  // --- API ------------------------------------------------------------------
  app.get('/api/health', (req, res) => res.json({ ok: true, name: 'sitecraft', storage: store.kind }));
  app.use('/api/projects', projectsRouter);
  app.use('/api/uploads', uploadsRouter);
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  // --- Static files ---------------------------------------------------------
  app.use('/uploads', express.static(config.uploadsDir, { maxAge: '7d' }));
  app.use('/sites', express.static(config.exportsDir)); // exported sites, viewable in the browser
  app.use('/shared', express.static(path.join(__dirname, 'shared')));
  app.use(express.static(path.join(__dirname, 'public')));

  // --- Errors ---------------------------------------------------------------
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    const status = err.status || err.statusCode || 500;
    if (status >= 500) console.error(err);
    res.status(status).json({ error: status < 500 || err.expose ? err.message : 'Something went wrong on the server.' });
  });

  return app;
}

async function start() {
  const store = createStore(config);
  await store.init();
  const app = createApp(store);
  app.listen(config.port, () => {
    console.log(`SiteCraft is running at http://localhost:${config.port}`);
    console.log(`  projects: ${config.projectsDir}`);
    console.log(`  exports:  ${config.exportsDir}`);
  });
}

if (require.main === module) {
  start().catch((err) => {
    console.error('Failed to start SiteCraft:', err);
    process.exit(1);
  });
}

module.exports = { createApp };
