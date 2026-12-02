/* Wires everything together: startup, autosave, top bar, shortcuts, dialogs. */
window.SC = window.SC || {};
(function (SC) {
  'use strict';
  const R = window.SiteRenderer;
  const h = SC.h;
  const state = SC.state;
  const $ = (id) => document.getElementById(id);
  const LAST_KEY = 'sitecraft:last';

  // ---------------------------------------------------------------------------
  // Change handling & autosave
  // ---------------------------------------------------------------------------
  let saveTimer = null;
  let saving = Promise.resolve();
  let dirty = false;

  function setStatus(text) { $('save-status').textContent = text; }

  function scheduleSave() {
    dirty = true;
    setStatus('Unsaved changes');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 700);
  }

  function saveNow() {
    clearTimeout(saveTimer);
    if (!dirty) return saving;
    dirty = false;
    const project = state.project;
    project.updatedAt = new Date().toISOString();
    setStatus('Saving…');
    saving = saving.then(() => SC.api.save(project))
      .then(() => setStatus(SC.api.mode === 'server' ? 'All changes saved' : 'Saved in this browser'))
      .catch((err) => { dirty = true; setStatus('Not saved'); SC.toast(err.message, 'error'); });
    return saving;
  }
  SC.saveNow = saveNow;

  SC.on('change', (o) => {
    if (o.noRender) { /* nothing visible changed */ }
    else if (o.only && !o.structure) SC.canvas.renderElement(o.only);
    else if (o.section && !o.structure) SC.canvas.renderSection(o.section);
    else SC.canvas.render();
    if (o.structure || o.panels) SC.panels.render();
    if (o.structure || o.layers) SC.left.refresh();
    if (o.structure || o.pages || o.history) refreshTopbar();
    refreshUndo();
    if (!o.noSave) scheduleSave();
  });

  SC.on('select', () => {
    SC.canvas.updateSelection();
    SC.panels.render();
    if (SC.left.tab === 'layers') SC.left.render();
  });
  SC.on('editing', () => SC.panels.render());

  function refreshUndo() {
    document.querySelector('[data-action="undo"]').disabled = !SC.canUndo();
    document.querySelector('[data-action="redo"]').disabled = !SC.canRedo();
  }

  function refreshTopbar() {
    const name = $('project-name');
    if (document.activeElement !== name) name.value = state.project.name;
    const select = $('page-select');
    select.innerHTML = '';
    state.project.pages.forEach((p) => select.append(h('option', { value: p.id }, p.name)));
    select.append(h('option', { value: '__new' }, '+ New page'));
    select.value = state.pageId;
  }

  $('project-name').addEventListener('input', (e) => {
    const v = e.target.value;
    SC.mutate((p) => { p.name = v || 'Untitled site'; }, { key: 'project-name', noRender: true });
  });
  $('page-select').addEventListener('change', (e) => {
    if (e.target.value === '__new') { SC.actions.addPage(); return; }
    SC.actions.switchPage(e.target.value);
  });

  // ---------------------------------------------------------------------------
  // Loading projects
  // ---------------------------------------------------------------------------
  async function openProject(project) {
    if (state.editingId) SC.canvas.stopEditing();
    await saveNow();
    state.project = project;
    state.pageId = project.pages[0].id;
    state.sel = null;
    SC.resetHistory();
    SC.ls.set(LAST_KEY, project.id);
    refreshTopbar();
    refreshUndo();
    SC.canvas.render();
    SC.canvas.fit();
    SC.panels.render();
    SC.left.render();
    setStatus(SC.api.mode === 'server' ? 'All changes saved' : 'Saved in this browser');
  }

  async function createFromTemplate(tpl) {
    const project = tpl.make();
    const created = await SC.api.create(project);
    await openProject(created);
    SC.toast('Created "' + created.name + '"', 'success');
  }

  // ---------------------------------------------------------------------------
  // Dialogs
  // ---------------------------------------------------------------------------
  async function projectsDialog() {
    await saveNow();
    let list = [];
    try { list = await SC.api.list(); } catch (err) { SC.toast(err.message, 'error'); }
    const fmt = (d) => d ? new Date(d).toLocaleString() : '';

    const templates = h('div', { class: 'project-grid' }, SC.templates.map((t) => {
      const sample = t.make();
      return h('button', { class: 'project-card', onclick: async () => { m.close(); await createFromTemplate(t); } },
        SC.canvas.thumbnail(sample.pages[0].sections.slice(0, 2), 220),
        h('div', { class: 'meta' }, h('b', {}, t.name), h('small', {}, t.description)));
    }));

    const rows = h('div', {}, list.length ? list.map((p) => h('div', { class: 'project-row' + (state.project && p.id === state.project.id ? ' current' : '') },
      h('div', { class: 'grow' }, h('b', {}, p.name), h('br'), h('small', {}, (p.pageCount || 1) + ' page(s) · edited ' + fmt(p.updatedAt))),
      h('button', { class: 'btn small', onclick: async () => { try { await openProject(await SC.api.get(p.id)); m.close(); } catch (err) { SC.toast(err.message, 'error'); } } }, 'Open'),
      h('button', { class: 'btn small danger', onclick: async () => {
        if (state.project && p.id === state.project.id) { SC.toast('You cannot delete the project that is open.', 'error'); return; }
        if (!(await SC.confirm('Delete "' + p.name + '" permanently?', 'Delete'))) return;
        await SC.api.remove(p.id);
        m.close();
        projectsDialog();
      } }, 'Delete'))) : h('p', { class: 'hint' }, 'No saved projects yet.'));

    const m = SC.modal({
      title: 'Projects',
      size: 'wide',
      body: [
        h('div', { class: 'panel-heading' }, 'Start something new'), templates,
        h('div', { class: 'panel-heading', style: { marginTop: '24px' } }, 'Your projects ' + (SC.api.mode === 'server' ? '(saved on the server)' : '(saved in this browser)')), rows
      ],
      actions: [
        h('button', { class: 'btn', onclick: importProject }, '⬆ Open a project file (.json)'),
        h('button', { class: 'btn', onclick: () => SC.download(JSON.stringify(state.project, null, 2), R.slugify(state.project.name) + '.sitecraft.json', 'application/json') }, '⬇ Save current as .json')
      ]
    });
  }

  async function importProject() {
    const file = await SC.pickFile('json-input');
    if (!file) return;
    try {
      const project = JSON.parse(await file.text());
      if (!project || !Array.isArray(project.pages)) throw new Error('That file is not a SiteCraft project.');
      project.id = SC.uid('site');
      project.name = (project.name || 'Imported site');
      const created = await SC.api.create(project);
      document.querySelectorAll('.modal-backdrop').forEach((n) => n.remove());
      await openProject(created);
      SC.toast('Imported "' + created.name + '"', 'success');
    } catch (err) {
      SC.toast('Could not import: ' + err.message, 'error');
    }
  }

  /** Collect every file of the site, including images, for a zip download. */
  async function collectFiles() {
    const site = R.buildSite(state.project);
    const files = site.files.map((f) => ({ path: f.path, data: f.content }));
    for (const a of site.assets) {
      try {
        if (a.source.indexOf('data:') === 0) files.push({ path: a.path, data: SC.dataUrlToBytes(a.source) });
        else files.push({ path: a.path, data: new Uint8Array(await (await fetch(a.source)).arrayBuffer()) });
      } catch (e) { SC.toast('Could not include ' + a.source, 'error'); }
    }
    files.push({ path: 'project.json', data: JSON.stringify(state.project, null, 2) });
    return { site, files };
  }

  function exportDialog() {
    if (state.editingId) SC.canvas.stopEditing();
    const site = R.buildSite(state.project);
    const code = h('pre', { class: 'code-view' });
    const tabs = h('div', { class: 'code-tabs' });
    let current = site.files[0];
    const show = (file) => {
      current = file;
      code.textContent = file.content;
      tabs.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.textContent === file.path));
    };
    site.files.forEach((f) => tabs.append(h('button', { onclick: () => show(f) }, f.path)));
    const slug = R.slugify(state.project.name) || 'site';
    const lines = site.files.reduce((n, f) => n + f.content.split('\n').length, 0);

    const actions = [
      h('button', { class: 'btn', onclick: async () => { await navigator.clipboard.writeText(current.content); SC.toast('Copied ' + current.path); } }, '⧉ Copy this file'),
      h('button', { class: 'btn', onclick: () => SC.download(current.content, current.path) }, '⬇ This file')
    ];
    if (SC.api.mode === 'server') {
      actions.push(h('button', { class: 'btn', onclick: async () => {
        try {
          await saveNow();
          const r = await SC.api.publish(state.project.id);
          SC.toast('Exported to ' + r.dir, 'success');
          window.open(r.url, '_blank');
        } catch (err) { SC.toast(err.message, 'error'); }
      } }, '🚀 Export to server folder & open'));
    }
    actions.push(h('button', { class: 'btn primary', onclick: async () => {
      const { files } = await collectFiles();
      SC.download(SC.makeZip(files.map((f) => ({ path: slug + '/' + f.path, data: f.data }))), slug + '.zip');
    } }, '⬇ Download .zip'));

    SC.modal({
      title: 'Export your website',
      size: 'wide',
      body: [
        h('div', { class: 'export-info' },
          h('b', {}, site.files.length + ' files · ' + lines + ' lines of hand-editable code'),
          site.assets.length ? ' · ' + site.assets.length + ' image(s) in ' : null,
          site.assets.length ? h('code', {}, 'assets/') : null,
          h('br'),
          'Upload the folder to any static host (Netlify, GitHub Pages, Vercel, S3, your own server). ',
          h('code', {}, 'project.json'), ' lets you re-open the site in SiteCraft later.'),
        tabs, code
      ],
      actions
    });
    show(current);
  }

  function previewDialog() {
    if (state.editingId) SC.canvas.stopEditing();
    let pageId = state.pageId;
    const frame = h('iframe', { class: 'preview-frame', title: 'Site preview' });
    const load = () => { frame.srcdoc = R.buildPreview(state.project, pageId); };
    frame.addEventListener('load', () => {
      const doc = frame.contentDocument;
      if (!doc) return;
      // srcdoc pages can't follow relative links, so handle them here.
      doc.addEventListener('click', (e) => {
        const a = e.target.closest('a[href]');
        if (!a) return;
        const href = a.getAttribute('href');
        if (/^#/.test(href)) {
          e.preventDefault();
          const t = href.length > 1 && doc.getElementById(href.slice(1));
          if (t) t.scrollIntoView({ behavior: 'smooth' });
        } else if (/^[\w-]+\.html(#.*)?$/.test(href)) {
          e.preventDefault();
          const slug = href.split('.html')[0];
          const page = state.project.pages.find((p, i) => (i === 0 ? 'index' : R.slugify(p.slug || p.name)) === slug);
          if (page) { pageId = page.id; load(); }
        } else if (!a.target) {
          e.preventDefault();
          window.open(a.href, '_blank', 'noopener');
        }
      });
    });
    const sizes = [['Desktop', '100%'], ['Tablet', '820px'], ['Phone', '390px']];
    const initial = window.innerWidth < 860 ? 2 : 0;
    const sizeBtns = h('div', { class: 'segmented', style: { width: '280px' } }, sizes.map(([label, w], i) =>
      h('button', { class: i === initial ? 'on' : '', onclick: (e) => {
        frame.style.width = w;
        e.target.parentNode.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === e.target));
      } }, label)));
    const m = SC.modal({ title: 'Preview', size: 'full', body: h('div', { class: 'preview-wrap' }, frame) });
    m.body.style.padding = '0';
    m.body.style.display = 'flex';
    m.box.querySelector('.modal-head h2').after(sizeBtns);
    if (window.innerWidth < 860) frame.style.width = '100%';
    load();
  }

  // ---------------------------------------------------------------------------
  // Top bar, mobile bar
  // ---------------------------------------------------------------------------
  const ACTIONS = {
    projects: projectsDialog,
    undo: () => SC.undo(),
    redo: () => SC.redo(),
    'zoom-in': () => SC.canvas.setZoom(state.zoom * 1.2),
    'zoom-out': () => SC.canvas.setZoom(state.zoom / 1.2),
    'zoom-fit': () => SC.canvas.fit(),
    preview: previewDialog,
    export: exportDialog,
    'toggle-left': () => { document.body.classList.toggle('show-left'); document.body.classList.remove('show-right'); },
    'toggle-right': () => { document.body.classList.toggle('show-right'); document.body.classList.remove('show-left'); }
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action]');
    if (b && ACTIONS[b.dataset.action]) ACTIONS[b.dataset.action]();
  });

  // ---------------------------------------------------------------------------
  // Keyboard shortcuts
  // ---------------------------------------------------------------------------
  document.addEventListener('keydown', (e) => {
    if (document.querySelector('.modal-backdrop')) return;
    const t = e.target;
    const typing = t.matches && (t.matches('input, textarea, select') || t.isContentEditable);
    const mod = e.metaKey || e.ctrlKey;
    const key = e.key.toLowerCase();

    if (mod && key === 's') { e.preventDefault(); saveNow(); return; }
    if (typing) return;
    if (mod && key === 'z') { e.preventDefault(); if (e.shiftKey) SC.redo(); else SC.undo(); return; }
    if (mod && key === 'y') { e.preventDefault(); SC.redo(); return; }
    if (mod && key === 'd') { e.preventDefault(); SC.actions.duplicateSelection(); return; }
    if (mod && key === 'c') { SC.actions.copy(); return; }
    if (mod && key === 'v') { SC.actions.paste(); return; }
    if (mod && (key === '=' || key === '+')) { e.preventDefault(); SC.canvas.setZoom(state.zoom * 1.2); return; }
    if (mod && key === '-') { e.preventDefault(); SC.canvas.setZoom(state.zoom / 1.2); return; }
    if (mod && key === '0') { e.preventDefault(); SC.canvas.fit(); return; }
    if (key === 'delete' || key === 'backspace') { e.preventDefault(); SC.actions.deleteSelection(); return; }
    if (key === 'escape') { SC.select(null); return; }
    if (key === 'enter' && state.sel && state.sel.kind === 'el') { e.preventDefault(); SC.canvas.startEditing(state.sel.id); return; }
    const step = e.shiftKey ? 10 : 1;
    const arrows = { arrowleft: [-step, 0], arrowright: [step, 0], arrowup: [0, -step], arrowdown: [0, step] };
    if (arrows[key] && state.sel && state.sel.kind === 'el') { e.preventDefault(); SC.actions.nudge(arrows[key][0], arrows[key][1]); }
  });

  // Drop image files straight onto the canvas
  const stage = $('stage');
  stage.addEventListener('dragover', (e) => { if ([...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
  stage.addEventListener('drop', (e) => {
    const file = [...e.dataTransfer.files].find((f) => /^image\//.test(f.type));
    if (!file) return;
    e.preventDefault();
    SC.actions.addImageFromFile(file);
  });

  // Ctrl/Cmd + wheel zooms the canvas
  stage.addEventListener('wheel', (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    SC.canvas.setZoom(state.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1));
  }, { passive: false });

  window.addEventListener('beforeunload', (e) => { if (dirty) { saveNow(); e.preventDefault(); e.returnValue = ''; } });

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  async function start() {
    $('canvas-fonts').href = R.googleFontsHref(R.FONT_NAMES);
    await SC.api.init();
    let project = null;
    const last = SC.ls.get(LAST_KEY);
    if (last) { try { project = await SC.api.get(last); } catch (e) { project = null; } }
    if (!project) {
      const list = await SC.api.list().catch(() => []);
      if (list.length) { try { project = await SC.api.get(list[0].id); } catch (e) { project = null; } }
    }
    if (!project) project = await SC.api.create(SC.templates[0].make());
    await openProject(project);
    if (SC.api.mode === 'local' && !SC.ls.get('sitecraft:welcomed')) {
      SC.ls.set('sitecraft:welcomed', '1');
      SC.toast('Running without the Node server: projects are saved in this browser.');
    }
  }
  start().catch((err) => { console.error(err); SC.toast('SiteCraft failed to start: ' + err.message, 'error'); });
})(window.SC);
