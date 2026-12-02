const express = require('express');
const crypto = require('crypto');
const config = require('../config');
const { asyncRoute, httpError, isValidId } = require('../utils/http');
const { validateProject } = require('../utils/validate');
const { exportProject } = require('../services/exportService');

const router = express.Router();
const store = (req) => req.app.locals.store;

async function load(req) {
  const project = await store(req).get(req.params.id);
  if (!project) throw httpError(404, 'Project not found.');
  return project;
}

// List projects (summaries only)
router.get('/', asyncRoute(async (req, res) => {
  res.json(await store(req).list());
}));

// Create a project (the editor sends a template-built document)
router.post('/', asyncRoute(async (req, res) => {
  const project = req.body || {};
  if (!isValidId(project.id)) project.id = 'site-' + crypto.randomBytes(5).toString('hex');
  if (await store(req).get(project.id)) throw httpError(409, 'A project with this id already exists.');
  project.createdAt = project.updatedAt = new Date().toISOString();
  const problem = validateProject(project);
  if (problem) throw httpError(400, problem);
  res.status(201).json(await store(req).save(project));
}));

router.get('/:id', asyncRoute(async (req, res) => {
  res.json(await load(req));
}));

// Save (replace) a project
router.put('/:id', asyncRoute(async (req, res) => {
  const project = req.body || {};
  if (project.id !== req.params.id) throw httpError(400, 'Project id does not match the URL.');
  const problem = validateProject(project);
  if (problem) throw httpError(400, problem);
  project.updatedAt = new Date().toISOString();
  await store(req).save(project);
  res.json({ ok: true, updatedAt: project.updatedAt });
}));

router.delete('/:id', asyncRoute(async (req, res) => {
  const removed = await store(req).remove(req.params.id);
  if (!removed) throw httpError(404, 'Project not found.');
  res.json({ ok: true });
}));

// Write the deployable site to exports/<slug>/ and return where it lives
router.post('/:id/export', asyncRoute(async (req, res) => {
  const project = await load(req);
  const result = await exportProject(project, config);
  res.json(result);
}));

module.exports = router;
