#!/usr/bin/env node
/*
 * Export a saved project (or a project.json file) from the command line,
 * e.g. in a CI/CD pipeline:
 *
 *   npm run export -- site-abc123          (by project id, from data/projects)
 *   npm run export -- ./my-site.json       (from a project file)
 */
const fs = require('fs/promises');
const config = require('../src/config');
const { exportProject } = require('../src/services/exportService');

async function main() {
  const arg = process.argv[2];
  if (!arg) {
    console.log('Usage: npm run export -- <project-id | path/to/project.json>');
    process.exit(1);
  }
  const file = arg.endsWith('.json') ? arg : `${config.projectsDir}/${arg}.json`;
  const project = JSON.parse(await fs.readFile(file, 'utf8'));
  const result = await exportProject(project, config);
  console.log(`Exported "${project.name}" to ${result.dir}`);
  result.files.forEach((f) => console.log('  ' + f));
  if (result.missing.length) console.warn('Missing uploads:', result.missing.join(', '));
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
