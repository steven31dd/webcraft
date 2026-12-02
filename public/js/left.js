/* Left panel: Add elements, ready-made Blocks, Layers and Pages. */
window.SC = window.SC || {};
(function (SC) {
  'use strict';
  const R = window.SiteRenderer;
  const h = SC.h;
  const state = SC.state;
  const body = document.getElementById('left-body');
  const tabs = document.getElementById('left-tabs');
  const L = SC.left = { tab: 'add' };

  const ICON = { text: 'T', button: '▭', image: '🖼', shape: '◆', video: '▶', html: '</>' };

  L.show = function (tab) {
    L.tab = tab;
    tabs.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    L.render();
    if (window.innerWidth <= 860) { document.body.classList.add('show-left'); document.body.classList.remove('show-right'); }
  };
  tabs.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) L.show(b.dataset.tab); });

  L.render = function () {
    const scroll = body.scrollTop;
    body.innerHTML = '';
    ({ add: addTab, blocks: blocksTab, layers: layersTab, pages: pagesTab })[L.tab]();
    body.scrollTop = scroll;
  };
  /** Re-render only tabs that show live project data. */
  L.refresh = function () { if (L.tab === 'layers' || L.tab === 'pages') L.render(); };

  const add = (make) => () => {
    SC.actions.addElement(make());
    if (window.innerWidth <= 860) document.body.classList.remove('show-left');
  };

  // ---------------------------------------------------------------------------
  function addTab() {
    const p = SC.presets;
    body.append(
      h('div', { class: 'panel-heading' }, 'Text'),
      h('button', { class: 'add-text', style: { fontSize: '22px', fontWeight: 800 }, onclick: add(p.heading) }, 'Add a heading'),
      h('button', { class: 'add-text', style: { fontSize: '16px', fontWeight: 600 }, onclick: add(p.subheading) }, 'Add a subheading'),
      h('button', { class: 'add-text', onclick: add(p.body) }, 'Add a little bit of body text'),
      h('div', { class: 'tile-grid cols-2' },
        h('button', { class: 'tile wide', onclick: add(p.label) }, h('b', { style: { letterSpacing: '2px', fontSize: '10px' } }, 'LABEL')),
        h('button', { class: 'tile wide', onclick: add(p.quote) }, h('i', { style: { fontFamily: 'Georgia, serif', fontSize: '14px' } }, '“Quote”'))),

      h('div', { class: 'panel-heading' }, 'Buttons'),
      h('div', { class: 'tile-grid cols-2' },
        h('button', { class: 'tile wide', onclick: add(p.button) }, h('span', { style: { background: 'var(--accent)', color: 'var(--accent-ink)', padding: '6px 14px', borderRadius: '99px', fontWeight: 600 } }, 'Button')),
        h('button', { class: 'tile wide', onclick: add(p.buttonOutline) }, h('span', { style: { border: '2px solid var(--accent)', color: 'var(--accent)', padding: '5px 12px', borderRadius: '99px', fontWeight: 600 } }, 'Outline'))),

      h('div', { class: 'panel-heading' }, 'Media'),
      h('button', { class: 'btn primary block', onclick: async () => { const f = await SC.pickFile(); if (f) SC.actions.addImageFromFile(f); } }, '⬆ Upload an image'),
      h('div', { class: 'tile-grid cols-2', style: { marginTop: '6px' } },
        h('button', { class: 'tile wide', onclick: add(p.image) }, h('span', { class: 'big' }, '🖼'), 'Stock photo'),
        h('button', { class: 'tile wide', onclick: add(p.video) }, h('span', { class: 'big' }, '▶'), 'Video')),

      h('div', { class: 'panel-heading' }, 'Shapes & lines'),
      h('div', { class: 'tile-grid' },
        ['rect', 'rounded', 'ellipse', 'triangle', 'diamond', 'hexagon', 'star', 'arrow'].map((kind) => h('button', {
          class: 'tile', title: kind, onclick: add(() => p.shape(kind))
        }, h('div', { class: 'shape-preview', style: { borderRadius: kind === 'ellipse' ? '50%' : kind === 'rounded' ? '8px' : '0', clipPath: R.CLIP_PATHS[kind] || 'none' } }))),
        h('button', { class: 'tile', title: 'Line', onclick: add(() => p.shape('line')) }, h('div', { style: { width: '70%', height: '3px', background: 'currentColor', borderRadius: '2px' } }))),

      h('div', { class: 'panel-heading' }, 'Advanced'),
      h('button', { class: 'tile wide', style: { width: '100%' }, onclick: add(p.html) }, h('span', { class: 'big' }, '</>'), 'Custom HTML / embed'),
      h('p', { class: 'hint' }, 'Tip: elements are added to the selected section, or the one in view. Drag them onto another section to move them there.'));
  }

  // ---------------------------------------------------------------------------
  function blocksTab() {
    body.append(
      h('div', { class: 'panel-heading' }, 'Ready-made sections'),
      h('p', { class: 'hint' }, 'Inserted after the selected section. Everything inside is fully editable.'));
    SC.blocks.forEach((b) => {
      const sample = b.make();
      body.append(h('button', {
        class: 'block-card',
        onclick: () => { SC.actions.insertBlock(b.make()); if (window.innerWidth <= 860) document.body.classList.remove('show-left'); }
      }, SC.canvas.thumbnail([sample], 270), h('div', { class: 'block-label' }, b.name, h('small', {}, sample.elements.length + ' items'))));
    });
  }

  // ---------------------------------------------------------------------------
  function layersTab() {
    const page = SC.page();
    body.append(h('div', { class: 'panel-heading' }, 'Layers on "' + page.name + '"'),
      h('p', { class: 'hint' }, 'Top of each list is in front. Click to select.'));
    page.sections.forEach((sec) => {
      const selSec = state.sel && state.sel.kind === 'section' && state.sel.id === sec.id;
      body.append(h('div', { class: 'list-row section-row' + (selSec ? ' active' : ''), onclick: () => SC.select({ kind: 'section', id: sec.id }) },
        h('span', { class: 'type-ico' }, '▤'), h('span', { class: 'grow' }, sec.name)));
      sec.elements.slice().sort((a, b) => (b.z || 0) - (a.z || 0)).forEach((el) => {
        const active = state.sel && state.sel.kind === 'el' && state.sel.id === el.id;
        const stop = (fn) => (e) => { e.stopPropagation(); fn(); };
        body.append(h('div', {
          class: 'list-row' + (active ? ' active' : '') + (el.hidden ? ' is-dim' : ''),
          style: { paddingLeft: '22px' },
          onclick: () => { if (!el.hidden) SC.select({ kind: 'el', id: el.id }); }
        },
        h('span', { class: 'type-ico' }, ICON[el.type]),
        h('span', { class: 'grow' }, el.name),
        h('button', { class: 'mini-btn', title: 'Bring forward', onclick: stop(() => SC.actions.arrange(el.id, 'up')) }, '↑'),
        h('button', { class: 'mini-btn', title: 'Send backward', onclick: stop(() => SC.actions.arrange(el.id, 'down')) }, '↓'),
        h('button', { class: 'mini-btn' + (el.locked ? ' on' : ''), title: el.locked ? 'Unlock' : 'Lock', onclick: stop(() => SC.actions.toggle(el.id, 'locked')) }, el.locked ? '🔒' : '🔓'),
        h('button', { class: 'mini-btn' + (el.hidden ? ' on' : ''), title: el.hidden ? 'Show' : 'Hide', onclick: stop(() => {
          if (!el.hidden && state.sel && state.sel.id === el.id) SC.select(null);
          SC.actions.toggle(el.id, 'hidden');
        }) }, el.hidden ? '◌' : '👁')));
      });
    });
  }

  // ---------------------------------------------------------------------------
  function pagesTab() {
    const pages = state.project.pages;
    body.append(h('div', { class: 'panel-heading' }, 'Pages'),
      h('p', { class: 'hint' }, 'Each page exports as its own .html file and shares one styles.css. The first page is index.html.'));
    pages.forEach((p, i) => {
      const file = (i === 0 ? 'index' : R.slugify(p.slug || p.name) || 'page') + '.html';
      body.append(h('div', { class: 'list-row' + (p.id === state.pageId ? ' active' : ''), onclick: () => SC.actions.switchPage(p.id) },
        h('span', { class: 'type-ico' }, i === 0 ? '⌂' : '❐'),
        h('span', { class: 'grow' }, p.name, h('br'), h('small', { style: { color: 'var(--muted)', fontWeight: 400 } }, file)),
        h('button', { class: 'mini-btn', title: 'Move up', disabled: i === 0, onclick: (e) => { e.stopPropagation(); SC.actions.movePage(p.id, -1); } }, '↑'),
        h('button', { class: 'mini-btn', title: 'Duplicate', onclick: (e) => { e.stopPropagation(); SC.actions.addPage(p); } }, '⧉'),
        h('button', { class: 'mini-btn', title: 'Delete', onclick: (e) => { e.stopPropagation(); SC.actions.deletePage(p.id); } }, '🗑')));
    });
    body.append(h('div', { class: 'btn-row' }, h('button', { class: 'btn primary block', onclick: () => SC.actions.addPage() }, '+ Add a page')),
      h('p', { class: 'hint' }, 'Rename a page or set its SEO title by clicking an empty spot outside the canvas.'));
  }
})(window.SC);
