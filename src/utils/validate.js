/*
 * Light structural validation of a project document.
 * Returns an error message, or null when the project looks fine.
 */
const { ELEMENT_TYPES } = require('../../shared/renderer');
const { isValidId } = require('./http');

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

function validateProject(p) {
  if (!isObj(p)) return 'Project must be an object.';
  if (!isValidId(p.id)) return 'Project id must use letters, numbers and dashes.';
  if (typeof p.name !== 'string' || !p.name.trim()) return 'Project needs a name.';
  if (!isObj(p.settings)) return 'Project settings are missing.';
  if (!Array.isArray(p.pages) || !p.pages.length) return 'Project needs at least one page.';

  for (const page of p.pages) {
    if (!isObj(page) || typeof page.id !== 'string') return 'Every page needs an id.';
    if (!Array.isArray(page.sections)) return `Page "${page.name}" has no sections list.`;
    for (const sec of page.sections) {
      if (!isObj(sec) || typeof sec.id !== 'string') return 'Every section needs an id.';
      if (!isNum(sec.height)) return `Section "${sec.name}" needs a numeric height.`;
      if (!Array.isArray(sec.elements)) return `Section "${sec.name}" has no elements list.`;
      for (const el of sec.elements) {
        if (!isObj(el) || typeof el.id !== 'string') return 'Every element needs an id.';
        if (!ELEMENT_TYPES.includes(el.type)) return `Unknown element type "${el.type}".`;
        if (![el.x, el.y, el.w, el.h].every(isNum)) return `Element "${el.name}" needs numeric x, y, w and h.`;
      }
    }
  }
  return null;
}

module.exports = { validateProject };
