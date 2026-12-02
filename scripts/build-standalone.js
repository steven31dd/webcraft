#!/usr/bin/env node
/*
 * Bundle the editor into ONE self-contained HTML file (dist/sitecraft.html).
 * It runs without the Node server: projects are kept in the browser's
 * localStorage and exports download as a .zip.
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const pub = path.join(root, 'public');
let html = fs.readFileSync(path.join(pub, 'index.html'), 'utf8');

const read = (rel) => {
  const file = rel.startsWith('shared/') ? path.join(root, rel) : path.join(pub, rel);
  return fs.readFileSync(file, 'utf8');
};

html = html.replace(/<link rel="stylesheet" href="(css\/[^"]+)">/g, (m, href) => `<style>\n${read(href)}\n</style>`);
html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, src) =>
  `<script>\n/* ${src} */\n${read(src).replace(/<\/script/gi, '<\\/script')}\n</script>`);

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
const out = path.join(root, 'dist', 'sitecraft.html');
fs.writeFileSync(out, html);
console.log(`Wrote ${path.relative(root, out)} (${Math.round(html.length / 1024)} KB)`);
