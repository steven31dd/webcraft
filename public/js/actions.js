/* Editing commands used by the canvas, panels, keyboard shortcuts and menus. */
window.SC = window.SC || {};
(function (SC) {
  'use strict';
  const state = SC.state;
  const A = SC.actions = {};
  let clipboard = null;

  function freshIds(el) { el.id = SC.uid('el'); return el; }
  function cloneSection(sec) {
    const copy = SC.clone(sec);
    copy.id = SC.uid('sec');
    copy.elements.forEach(freshIds);
    return copy;
  }

  // ---- Elements ---------------------------------------------------------------
  A.addElement = function (el, opts) {
    opts = opts || {};
    let section = SC.canvas.targetSection();
    if (!section) {
      A.addSection(SC.blankSection(), 0);
      section = SC.page().sections[0];
    }
    const cw = state.project.settings.canvasWidth;
    if (opts.x == null) el.x = Math.round((cw - el.w) / 2);
    if (opts.y == null) {
      const cy = SC.canvas.visibleCenterY(section);
      el.y = Math.round(SC.clamp(cy - el.h / 2, 0, Math.max(0, section.height - el.h)));
    }
    el.z = SC.maxZ(section) + 1;
    SC.mutate(() => section.elements.push(el), { structure: true });
    SC.select({ kind: 'el', id: el.id });
    return el;
  };

  A.deleteElement = function (id) {
    const f = SC.findElement(id);
    if (!f) return;
    if (state.sel && state.sel.id === id) state.sel = null;
    SC.mutate(() => { f.section.elements.splice(f.section.elements.indexOf(f.el), 1); }, { structure: true });
    SC.emit('select');
  };

  A.duplicateElement = function (id) {
    const f = SC.findElement(id);
    if (!f) return;
    const copy = freshIds(SC.clone(f.el));
    copy.x += 20;
    copy.y += 20;
    copy.locked = false;
    copy.z = SC.maxZ(f.section) + 1;
    SC.mutate(() => f.section.elements.push(copy), { structure: true });
    SC.select({ kind: 'el', id: copy.id });
  };

  A.copy = function () {
    if (!state.sel) return;
    if (state.sel.kind === 'el') { const f = SC.findElement(state.sel.id); if (f) clipboard = { kind: 'el', data: SC.clone(f.el) }; }
    else { const s = SC.findSection(state.sel.id); if (s) clipboard = { kind: 'section', data: SC.clone(s) }; }
    if (clipboard) SC.toast('Copied');
  };

  A.paste = function () {
    if (!clipboard) return;
    if (clipboard.kind === 'section') {
      const page = SC.page();
      const idx = state.sel && state.sel.kind === 'section' ? page.sections.findIndex((s) => s.id === state.sel.id) + 1 : page.sections.length;
      A.addSection(cloneSection(clipboard.data), idx);
      return;
    }
    const el = freshIds(SC.clone(clipboard.data));
    el.x += 20;
    el.y += 20;
    clipboard.data.x += 20;
    clipboard.data.y += 20;
    A.addElement(el, { x: el.x, y: el.y });
  };

  /** Change stacking order. dir: 'up' | 'down' | 'top' | 'bottom' */
  A.arrange = function (id, dir) {
    const f = SC.findElement(id);
    if (!f) return;
    SC.mutate(() => {
      const list = f.section.elements.slice().sort((a, b) => (a.z || 0) - (b.z || 0));
      const i = list.indexOf(f.el);
      list.splice(i, 1);
      const to = dir === 'top' ? list.length : dir === 'bottom' ? 0 : dir === 'up' ? Math.min(list.length, i + 1) : Math.max(0, i - 1);
      list.splice(to, 0, f.el);
      list.forEach((e, n) => { e.z = n + 1; });
    }, { structure: true });
  };

  /** Align an element inside its section. */
  A.align = function (id, how) {
    const f = SC.findElement(id);
    if (!f) return;
    const cw = state.project.settings.canvasWidth;
    const H = f.section.height;
    const el = f.el;
    SC.mutate(() => {
      if (how === 'left') el.x = 0;
      if (how === 'center') el.x = Math.round((cw - el.w) / 2);
      if (how === 'right') el.x = cw - el.w;
      if (how === 'top') el.y = 0;
      if (how === 'middle') el.y = Math.round((H - el.h) / 2);
      if (how === 'bottom') el.y = H - el.h;
      if (how === 'full') { el.x = 0; el.w = cw; }
    }, { only: id, panels: true });
  };

  A.toggle = function (id, prop) {
    const f = SC.findElement(id);
    if (!f) return;
    SC.mutate(() => { f.el[prop] = !f.el[prop]; }, { structure: true });
  };

  A.nudge = function (dx, dy) {
    if (!state.sel || state.sel.kind !== 'el') return;
    const f = SC.findElement(state.sel.id);
    if (!f || f.el.locked) return;
    SC.mutate(() => { f.el.x += dx; f.el.y += dy; }, { only: f.el.id, panels: true, key: 'nudge:' + f.el.id });
  };

  A.deleteSelection = function () {
    if (!state.sel) return;
    if (state.sel.kind === 'el') A.deleteElement(state.sel.id);
    else A.sectionAction(state.sel.id, 'del');
  };

  A.duplicateSelection = function () {
    if (!state.sel) return;
    if (state.sel.kind === 'el') A.duplicateElement(state.sel.id);
    else A.sectionAction(state.sel.id, 'dup');
  };

  /** Insert an uploaded image, sized to the picture's own proportions. */
  A.addImageFromFile = async function (file) {
    try {
      SC.toast('Uploading…');
      const url = await SC.api.upload(file);
      const size = await new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve([img.naturalWidth, img.naturalHeight]);
        img.onerror = () => resolve([4, 3]);
        img.src = url;
      });
      const w = Math.min(480, size[0] || 480);
      const el = SC.presets.image();
      el.src = url;
      el.name = (file.name || 'Image').replace(/\.[^.]+$/, '').slice(0, 30) || 'Image';
      el.w = Math.round(w);
      el.h = Math.round(w * (size[1] / (size[0] || 1)));
      A.addElement(el);
    } catch (err) {
      SC.toast(err.message, 'error');
    }
  };

  // ---- Sections ---------------------------------------------------------------
  A.addSection = function (section, index) {
    const page = SC.page();
    const sec = section || SC.blankSection();
    const at = index == null ? page.sections.length : index;
    SC.mutate(() => page.sections.splice(at, 0, sec), { structure: true });
    SC.select({ kind: 'section', id: sec.id });
    requestAnimationFrame(() => {
      const node = SC.canvas.sectionNodeFor(sec.id);
      if (node) node.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  };

  /** Insert a block after the selected section (or at the end). */
  A.insertBlock = function (section) {
    const page = SC.page();
    let at = page.sections.length;
    if (state.sel) {
      const id = state.sel.kind === 'section' ? state.sel.id : (SC.findElement(state.sel.id) || {}).section?.id;
      const i = page.sections.findIndex((s) => s.id === id);
      if (i >= 0) at = i + 1;
    }
    A.addSection(section, at);
  };

  A.sectionAction = async function (id, act) {
    const page = SC.page();
    const i = page.sections.findIndex((s) => s.id === id);
    if (i < 0) return;
    if (act === 'up' || act === 'down') {
      const j = act === 'up' ? i - 1 : i + 1;
      if (j < 0 || j >= page.sections.length) return;
      SC.mutate(() => { const [s] = page.sections.splice(i, 1); page.sections.splice(j, 0, s); }, { structure: true });
    } else if (act === 'dup') {
      const copy = cloneSection(page.sections[i]);
      copy.name += ' copy';
      A.addSection(copy, i + 1);
    } else if (act === 'del') {
      if (page.sections[i].elements.length && !(await SC.confirm('Delete the section "' + page.sections[i].name + '" and everything in it?', 'Delete'))) return;
      if (state.sel && (state.sel.id === id || (state.sel.kind === 'el' && page.sections[i].elements.some((e) => e.id === state.sel.id)))) state.sel = null;
      SC.mutate(() => page.sections.splice(i, 1), { structure: true });
      SC.emit('select');
    } else if (act === 'add') {
      A.addSection(SC.blankSection(), i + 1);
    }
  };

  // ---- Pages ----------------------------------------------------------------
  A.switchPage = function (id) {
    if (state.editingId) SC.canvas.stopEditing();
    state.pageId = id;
    state.sel = null;
    SC.emit('change', { structure: true, noSave: true });
    SC.emit('select');
    document.getElementById('stage').scrollTop = 0;
  };

  A.addPage = function (copyFrom) {
    const page = copyFrom
      ? Object.assign(SC.clone(copyFrom), { id: SC.uid('page'), name: copyFrom.name + ' copy', slug: '' })
      : { id: SC.uid('page'), name: 'Page ' + (state.project.pages.length + 1), slug: '', title: '', description: '', sections: [SC.blankSection()] };
    if (copyFrom) page.sections = page.sections.map(cloneSection);
    SC.mutate((p) => p.pages.push(page), { structure: true });
    A.switchPage(page.id);
  };

  A.deletePage = async function (id) {
    const pages = state.project.pages;
    if (pages.length < 2) { SC.toast('A site needs at least one page.', 'error'); return; }
    const page = pages.find((p) => p.id === id);
    if (!(await SC.confirm('Delete the page "' + page.name + '"?', 'Delete'))) return;
    SC.mutate((p) => { p.pages = p.pages.filter((x) => x.id !== id); }, { structure: true });
    if (state.pageId === id) A.switchPage(state.project.pages[0].id);
  };

  A.movePage = function (id, dir) {
    const pages = state.project.pages;
    const i = pages.findIndex((p) => p.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= pages.length) return;
    SC.mutate(() => { const [p] = pages.splice(i, 1); pages.splice(j, 0, p); }, { structure: true });
  };
})(window.SC);
