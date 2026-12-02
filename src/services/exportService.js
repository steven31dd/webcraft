/*
 * Export a project to a deployable folder:
 *
 *   exports/<site-name>/
 *     index.html, about.html, ...   one file per page
 *     styles.css                    all styles, commented
 *     script.js                     animations + your custom code
 *     assets/                       uploaded images
 *     project.json                  the editable source (re-import it any time)
 *
 * Upload the folder to any static host (Netlify, GitHub Pages, S3, nginx...).
 */
const fs = require('fs/promises');
const path = require('path');
const renderer = require('../../shared/renderer');

async function exportProject(project, config) {
  const site = renderer.buildSite(project);
  const slug = renderer.slugify(project.name) || project.id;
  const dir = path.join(config.exportsDir, slug);

  await fs.rm(dir, { recursive: true, force: true });
  await fs.mkdir(dir, { recursive: true });

  for (const file of site.files) {
    await fs.writeFile(path.join(dir, file.path), file.content);
  }

  const missing = [];
  if (site.assets.length) await fs.mkdir(path.join(dir, 'assets'), { recursive: true });
  for (const asset of site.assets) {
    const target = path.join(dir, asset.path);
    if (asset.source.startsWith('/uploads/')) {
      const source = path.join(config.uploadsDir, path.basename(asset.source));
      try { await fs.copyFile(source, target); } catch { missing.push(asset.source); }
    } else if (asset.source.startsWith('data:')) {
      const base64 = asset.source.slice(asset.source.indexOf(',') + 1);
      await fs.writeFile(target, Buffer.from(base64, 'base64'));
    }
  }

  await fs.writeFile(path.join(dir, 'project.json'), JSON.stringify(project, null, 2));

  return {
    slug,
    dir,
    url: `/sites/${slug}/`,
    files: site.files.map((f) => f.path).concat(site.assets.map((a) => a.path), ['project.json']),
    missing
  };
}

module.exports = { exportProject };
