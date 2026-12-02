/*
 * Editor state + undo/redo history + a tiny event bus.
 *
 * Every change to the project goes through SC.mutate(fn, opts) so it can be
 * undone. opts tells the UI what to refresh:
 *   only: elementId   re-render just that element on the canvas
 *   panels: true      rebuild the properties panel
 *   structure: true   rebuild everything (canvas, panels, layers)
 *   key: 'x'          merge rapid edits with the same key into one undo step
 */
window.SC = window.SC || {};
(function (SC) {
  'use strict';

  const state = SC.state = {
    project: null,
    pageId: null,
    sel: null, // { kind: 'el' | 'section', id }
    zoom: 1,
    editingId: null
  };

  const listeners = {};
  SC.on = (evt, fn) => { (listeners[evt] = listeners[evt] || []).push(fn); };
  SC.emit = (evt, data) => (listeners[evt] || []).forEach((fn) => fn(data || {}));

  // ---- Lookups --------------------------------------------------------------
  SC.page = () => state.project.pages.find((p) => p.id === state.pageId) || state.project.pages[0];
  SC.findSection = (id) => SC.page().sections.find((s) => s.id === id) || null;
  SC.findElement = (id) => {
    for (const section of SC.page().sections) {
      const el = section.elements.find((e) => e.id === id);
      if (el) return { el, section };
    }
    return null;
  };
  SC.maxZ = (section) => section.elements.reduce((m, e) => Math.max(m, e.z || 0), 0);

  // ---- Selection ------------------------------------------------------------
  SC.select = function (sel) {
    const same = (a, b) => (!a && !b) || (a && b && a.kind === b.kind && a.id === b.id);
    if (same(state.sel, sel)) return;
    state.sel = sel;
    SC.emit('select');
  };

  // ---- History ------------------------------------------------------------
  const past = [];
  const future = [];
  let lastKey = null;
  let lastTime = 0;

  SC.snapshot = () => JSON.stringify(state.project);
  SC.pushHistory = (snap) => {
    past.push(snap);
    if (past.length > 150) past.shift();
    future.length = 0;
    lastKey = null;
  };

  SC.mutate = function (fn, opts) {
    opts = opts || {};
    const now = Date.now();
    const merge = opts.key && opts.key === lastKey && now - lastTime < 1200;
    if (!merge) SC.pushHistory(SC.snapshot());
    lastKey = opts.key || null;
    lastTime = now;
    fn(state.project);
    SC.emit('change', opts);
  };

  function restore(json) {
    state.project = JSON.parse(json);
    if (!state.project.pages.some((p) => p.id === state.pageId)) state.pageId = state.project.pages[0].id;
    if (state.sel && !(state.sel.kind === 'el' ? SC.findElement(state.sel.id) : SC.findSection(state.sel.id))) state.sel = null;
    SC.emit('change', { structure: true });
  }

  SC.undo = () => { if (!past.length) return; future.push(SC.snapshot()); restore(past.pop()); lastKey = null; };
  SC.redo = () => { if (!future.length) return; past.push(SC.snapshot()); restore(future.pop()); lastKey = null; };
  SC.canUndo = () => past.length > 0;
  SC.canRedo = () => future.length > 0;
  SC.resetHistory = () => { past.length = 0; future.length = 0; lastKey = null; };
})(window.SC);
