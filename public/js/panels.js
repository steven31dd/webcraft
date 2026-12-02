/*
 * Right-hand properties panel. Shows controls for the selected element,
 * the selected section, or (with nothing selected) the page and site.
 */
window.SC = window.SC || {};
(function (SC) {
  'use strict';
  const R = window.SiteRenderer;
  const h = SC.h;
  const state = SC.state;
  const root = document.getElementById('props');
  const P = SC.panels = {};
  const openGroups = {}; // remember which groups were collapsed

  const TYPE_LABEL = { text: 'Text', button: 'Button', image: 'Image', shape: 'Shape', video: 'Video', html: 'Custom HTML' };
  const SHADOW_OPTIONS = [['', 'None'], [R.SHADOWS.soft, 'Soft'], [R.SHADOWS.medium, 'Medium'], [R.SHADOWS.strong, 'Strong'], [R.SHADOWS.glow, 'Glow']];

  // ---------------------------------------------------------------------------
  // Control helpers
  // ---------------------------------------------------------------------------
  function group(title, ...content) {
    const d = h('details', { class: 'group', open: openGroups[title] !== false }, h('summary', {}, title), h('div', { class: 'group-body' }, content));
    d.addEventListener('toggle', () => { openGroups[title] = d.open; });
    return d;
  }
  const field = (label, control) => h('label', { class: 'field' }, h('span', { class: 'field-label' }, label), control);
  const grid2 = (...c) => h('div', { class: 'grid2' }, c);
  const grid3 = (...c) => h('div', { class: 'grid3' }, c);

  function num(value, onInput, o) {
    o = o || {};
    return h('input', {
      type: 'number', value: value == null ? '' : value, step: o.step || 1, min: o.min, max: o.max, placeholder: o.placeholder || '',
      oninput: (e) => {
        const raw = e.target.value;
        if (raw === '') { onInput(undefined); return; }
        const v = parseFloat(raw);
        if (!isNaN(v)) onInput(v);
      }
    });
  }
  const txt = (value, onInput, o) => h('input', Object.assign({ type: 'text', value: value || '', spellcheck: 'false', oninput: (e) => onInput(e.target.value) }, o || {}));
  const area = (value, onInput, o) => h('textarea', Object.assign({ value: value || '', spellcheck: 'false', oninput: (e) => onInput(e.target.value) }, o || {}));
  function select(value, options, onChange) {
    return h('select', { value: value == null ? '' : String(value), onchange: (e) => onChange(e.target.value) },
      options.map((o) => Array.isArray(o) ? h('option', { value: String(o[0]) }, o[1]) : h('option', { value: String(o) }, o)));
  }
  const check = (checked, onChange, label) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked, onchange: (e) => onChange(e.target.checked) }), label);
  function segmented(value, options, onChange) {
    return h('div', { class: 'segmented' }, options.map(([v, label, title]) =>
      h('button', { type: 'button', class: String(value) === String(v) ? 'on' : '', title: title || label, onclick: () => onChange(v) }, label)));
  }
  function slider(value, min, max, step, onInput) {
    const n = num(value, (v) => { r.value = v; onInput(v); }, { step, min, max });
    const r = h('input', { type: 'range', min, max, step, value: value == null ? max : value, oninput: (e) => { n.value = e.target.value; onInput(parseFloat(e.target.value)); } });
    return h('div', { class: 'range-row' }, r, n);
  }
  const color = (value, onChange, o) => SC.colorControl(value, onChange, o);

  // ---------------------------------------------------------------------------
  // Mutation helpers
  // ---------------------------------------------------------------------------
  const editEl = (el, key, fn, extra) => SC.mutate(() => fn(el), Object.assign({ key: el.id + ':' + key, only: el.id }, extra || {}));
  const setProp = (el, key, extra) => (v) => editEl(el, key, (e) => { if (v === undefined || v === '') delete e[key]; else e[key] = v; }, extra);
  const setStyle = (el, key, extra) => (v) => editEl(el, 's.' + key, (e) => { if (v === undefined || v === '') delete e.style[key]; else e.style[key] = v; }, extra);
  const editSec = (sec, key, fn, extra) => SC.mutate(() => fn(sec), Object.assign({ key: sec.id + ':' + key, section: sec.id }, extra || {}));
  const setSecStyle = (sec, key, extra) => (v) => editSec(sec, 's.' + key, (s) => { if (v === undefined || v === '') delete s.style[key]; else s.style[key] = v; }, extra);
  const editSite = (key, fn, extra) => SC.mutate((p) => fn(p), Object.assign({ key: 'site:' + key }, extra || {}));

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  P.render = function () {
    const scroll = root.scrollTop;
    root.innerHTML = '';
    const sel = state.sel;
    if (sel && sel.kind === 'el') {
      const f = SC.findElement(sel.id);
      if (f) elementPanel(f.el, f.section);
    } else if (sel && sel.kind === 'section') {
      const s = SC.findSection(sel.id);
      if (s) sectionPanel(s);
    } else {
      pagePanel(SC.page());
    }
    root.scrollTop = scroll;
  };

  // ---------------------------------------------------------------------------
  // Element panel
  // ---------------------------------------------------------------------------
  function elementPanel(el, section) {
    const s = el.style;
    const isText = el.type === 'text' || el.type === 'button';
    const A = SC.actions;
    const actionBtn = (label, title, fn, cls) => h('button', { class: 'icon-btn ' + (cls || ''), title, onclick: fn }, label);

    root.append(h('div', { class: 'panel-head' },
      h('div', { class: 'panel-kind' }, TYPE_LABEL[el.type] + ' · in "' + section.name + '"'),
      field('Layer name', txt(el.name, setProp(el, 'name', { layers: true }))),
      h('div', { class: 'panel-actions' },
        actionBtn('⧉', 'Duplicate (Ctrl+D)', () => A.duplicateElement(el.id)),
        actionBtn('⤒', 'Bring to front', () => A.arrange(el.id, 'top')),
        actionBtn('↑', 'Bring forward', () => A.arrange(el.id, 'up')),
        actionBtn('↓', 'Send backward', () => A.arrange(el.id, 'down')),
        actionBtn('⤓', 'Send to back', () => A.arrange(el.id, 'bottom')),
        actionBtn(el.locked ? '🔒' : '🔓', el.locked ? 'Unlock' : 'Lock position', () => A.toggle(el.id, 'locked'), el.locked ? 'on' : ''),
        actionBtn('🗑', 'Delete (Del)', () => A.deleteElement(el.id), 'danger'))));

    // --- Content
    const content = [];
    if (el.type === 'text') {
      content.push(field('Text style', select(el.tag || 'p', [['h1', 'Heading 1 (page title)'], ['h2', 'Heading 2'], ['h3', 'Heading 3'], ['h4', 'Heading 4'], ['h5', 'Heading 5'], ['h6', 'Heading 6'], ['p', 'Paragraph']], setProp(el, 'tag'))));
      const editing = state.editingId === el.id;
      const fmt = (label, cmd, title) => h('button', {
        type: 'button', class: 'icon-btn', title,
        onmousedown: (e) => e.preventDefault(),
        onclick: () => {
          if (state.editingId === el.id) {
            if (cmd === 'createLink') {
              const url = prompt('Link address', 'https://');
              if (url) document.execCommand('createLink', false, url);
            } else document.execCommand(cmd);
          } else if (cmd === 'bold') setStyle(el, 'fontWeight', { panels: true })(Number(s.fontWeight) >= 600 ? 400 : 700);
          else if (cmd === 'italic') setStyle(el, 'italic', { panels: true })(!s.italic);
          else if (cmd === 'underline') setStyle(el, 'underline', { panels: true })(!s.underline);
          else SC.toast('Double-click the text and select a word to add a link.');
        }
      }, label);
      content.push(h('div', { class: 'btn-row' },
        fmt(h('b', {}, 'B'), 'bold', 'Bold'), fmt(h('i', {}, 'I'), 'italic', 'Italic'), fmt(h('u', {}, 'U'), 'underline', 'Underline'),
        fmt('🔗', 'createLink', 'Link selected words'), fmt('⌫', 'removeFormat', 'Clear formatting'),
        editing ? null : h('button', { class: 'btn small', onclick: () => SC.canvas.startEditing(el.id) }, '✎ Edit text')));
      content.push(h('p', { class: 'hint' }, editing ? 'Select words, then use the buttons to format just those words.' : 'Double-click the text on the canvas to type. Buttons above style the whole box.'));
    }
    if (el.type === 'button') {
      content.push(field('Label', txt(el.content, setProp(el, 'content'))));
    }
    if (el.type === 'image') {
      content.push(field('Image address (URL)', txt(el.src, setProp(el, 'src'), { placeholder: 'https://…' })));
      content.push(h('div', { class: 'btn-row' },
        h('button', { class: 'btn small', onclick: async () => {
          const file = await SC.pickFile();
          if (!file) return;
          try { const url = await SC.api.upload(file); setProp(el, 'src', { panels: true })(url); } catch (err) { SC.toast(err.message, 'error'); }
        } }, '⬆ Upload image'),
        h('button', { class: 'btn small', title: 'Match the box to the picture proportions', onclick: () => {
          const img = new Image();
          img.onload = () => editEl(el, 'ratio', (e) => { e.h = Math.round(e.w * img.naturalHeight / img.naturalWidth); }, { panels: true });
          img.src = el.src;
        } }, '↔ Original ratio')));
      content.push(field('Alt text (for accessibility & SEO)', txt(el.alt, setProp(el, 'alt'))));
      content.push(field('Fit', segmented(el.fit || 'cover', [['cover', 'Fill'], ['contain', 'Fit'], ['fill', 'Stretch']], setProp(el, 'fit', { panels: true }))));
    }
    if (el.type === 'video') {
      content.push(field('YouTube or Vimeo link', txt(el.src, setProp(el, 'src'))));
      content.push(field('Title (accessibility)', txt(el.alt, setProp(el, 'alt'))));
    }
    if (el.type === 'html') {
      content.push(field('HTML', area(el.content, setProp(el, 'content'), { rows: 8 })));
      content.push(h('p', { class: 'hint' }, 'Scripts inside custom HTML run on the exported site and in Preview, not on the canvas.'));
    }
    if (el.type === 'shape') {
      content.push(h('div', { class: 'tile-grid' }, R.SHAPES.map((kind) => h('button', {
        class: 'tile' + ((el.shape || 'rect') === kind ? ' on' : ''), title: kind,
        style: (el.shape || 'rect') === kind ? { borderColor: 'var(--accent)' } : null,
        onclick: () => setProp(el, 'shape', { panels: true })(kind)
      }, h('div', { class: 'shape-preview', style: { borderRadius: kind === 'ellipse' ? '50%' : '0', clipPath: R.CLIP_PATHS[kind] || 'none' } })))));
    }
    if (content.length) root.append(group('Content', content));

    // --- Position & size
    root.append(group('Position & size',
      grid2(field('X', num(el.x, setProp(el, 'x'))), field('Y', num(el.y, setProp(el, 'y'))),
        field('Width', num(el.w, setProp(el, 'w'), { min: 1 })),
        field('Height' + (el.type === 'text' ? ' (auto)' : ''), el.type === 'text' ? h('input', { type: 'number', value: el.h, disabled: true }) : num(el.h, setProp(el, 'h'), { min: 1 }))),
      field('Rotation', slider(el.rotate || 0, -180, 180, 1, setProp(el, 'rotate'))),
      field('Align in section', h('div', { class: 'btn-row', style: { margin: 0 } },
        [['left', '⇤', 'Left'], ['center', '↔', 'Centre horizontally'], ['right', '⇥', 'Right'], ['top', '⤒', 'Top'], ['middle', '↕', 'Centre vertically'], ['bottom', '⤓', 'Bottom'], ['full', '⟷', 'Full width']]
          .map(([how, icon, title]) => h('button', { class: 'icon-btn', title, onclick: () => A.align(el.id, how) }, icon))))));

    // --- Typography
    if (isText) {
      root.append(group('Typography',
        field('Font', select(s.fontFamily || '', [['', 'Site default (' + state.project.settings.defaultFont + ')']].concat(R.FONT_NAMES.map((f) => [f, f])), setStyle(el, 'fontFamily'))),
        grid2(
          field('Size', num(s.fontSize, setStyle(el, 'fontSize'), { min: 6 })),
          field('Weight', select(s.fontWeight || 400, [[300, 'Light'], [400, 'Regular'], [500, 'Medium'], [600, 'Semibold'], [700, 'Bold'], [800, 'Extra bold']], (v) => setStyle(el, 'fontWeight')(Number(v))))),
        field('Colour', color(s.color, setStyle(el, 'color'), { placeholder: 'inherit' })),
        field('Alignment', segmented(s.textAlign || 'left', [['left', '⇤', 'Left'], ['center', '≡', 'Centre'], ['right', '⇥', 'Right'], ['justify', '☰', 'Justify']], setStyle(el, 'textAlign', { panels: true }))),
        grid2(
          field('Line height', num(s.lineHeight, setStyle(el, 'lineHeight'), { step: 0.05, min: 0.5, placeholder: '1.5' })),
          field('Letter spacing', num(s.letterSpacing, setStyle(el, 'letterSpacing'), { step: 0.5, placeholder: '0' }))),
        field('Case', segmented(s.textTransform || 'none', [['none', 'Aa'], ['uppercase', 'AA'], ['lowercase', 'aa'], ['capitalize', 'Ab']], setStyle(el, 'textTransform', { panels: true }))),
        h('div', { class: 'btn-row' },
          check(!!s.italic, setStyle(el, 'italic'), 'Italic'),
          check(!!s.underline, setStyle(el, 'underline'), 'Underline'))));
    }

    // --- Fill, border, corners
    const g = s.gradient;
    root.append(group(el.type === 'image' ? 'Frame' : 'Fill & border',
      el.type === 'image' || el.type === 'video' ? null : field('Background', color(s.backgroundColor, setStyle(el, 'backgroundColor'))),
      el.type === 'image' || el.type === 'video' ? null : check(!!g, (on) => editEl(el, 'gradient', (e) => {
        if (on) e.style.gradient = { from: e.style.backgroundColor || '#6366f1', to: '#ec4899', angle: 135 }; else delete e.style.gradient;
      }, { panels: true }), 'Use a gradient'),
      g ? grid2(field('From', color(g.from, (v) => editEl(el, 'g.from', (e) => { e.style.gradient.from = v; }))),
        field('To', color(g.to, (v) => editEl(el, 'g.to', (e) => { e.style.gradient.to = v; })))) : null,
      g ? field('Angle', slider(g.angle == null ? 135 : g.angle, 0, 360, 5, (v) => editEl(el, 'g.angle', (e) => { e.style.gradient.angle = v; }))) : null,
      grid3(
        field('Border', num(s.borderWidth, setStyle(el, 'borderWidth'), { min: 0, placeholder: '0' })),
        field('Style', select(s.borderStyle || 'solid', ['solid', 'dashed', 'dotted', 'double'], setStyle(el, 'borderStyle'))),
        field('Radius', num(s.borderRadius, setStyle(el, 'borderRadius'), { min: 0, placeholder: '0' }))),
      field('Border colour', color(s.borderColor, setStyle(el, 'borderColor'))),
      isText || el.type === 'html' ? field('Padding', num(s.padding, setStyle(el, 'padding'), { min: 0, placeholder: '0' })) : null));

    // --- Effects
    root.append(group('Effects',
      field('Opacity', slider(s.opacity == null ? 1 : s.opacity, 0, 1, 0.05, setStyle(el, 'opacity'))),
      field('Shadow', select(s.boxShadow || '', SHADOW_OPTIONS.concat(s.boxShadow && !SHADOW_OPTIONS.some((o) => o[0] === s.boxShadow) ? [[s.boxShadow, 'Custom']] : []), setStyle(el, 'boxShadow', { panels: true }))),
      field('Custom shadow (CSS)', txt(s.boxShadow, setStyle(el, 'boxShadow'), { placeholder: '0 10px 30px rgba(0,0,0,.2)' })),
      field('Blur', slider(s.blur || 0, 0, 20, 1, setStyle(el, 'blur')))));

    // --- Hover
    root.append(group('Hover effect',
      h('p', { class: 'hint' }, 'Applied when a visitor points at the element. Try it in Preview.'),
      el.type !== 'image' && el.type !== 'video' ? field('Background on hover', color(s.hoverBg, setStyle(el, 'hoverBg'))) : null,
      isText ? field('Text colour on hover', color(s.hoverColor, setStyle(el, 'hoverColor'))) : null,
      field('Grow on hover', slider(s.hoverScale || 1, 0.8, 1.3, 0.01, setStyle(el, 'hoverScale'))),
      field('Shadow on hover', select(s.hoverShadow || '', SHADOW_OPTIONS, setStyle(el, 'hoverShadow')))));

    // --- Animation
    root.append(group('Animation',
      field('Entrance (when scrolled into view)', select(el.animation || 'none', R.ANIMATIONS.map((a) => [a, a === 'none' ? 'None' : a.replace('-', ' ')]), setProp(el, 'animation', { panels: true }))),
      el.animation && el.animation !== 'none' ? grid2(
        field('Duration (s)', num(el.animDuration == null ? 0.8 : el.animDuration, setProp(el, 'animDuration'), { step: 0.1, min: 0 })),
        field('Delay (s)', num(el.animDelay || 0, setProp(el, 'animDelay'), { step: 0.05, min: 0 }))) : null));

    // --- Link
    const link = el.link || {};
    const setLink = (key) => (v) => editEl(el, 'link.' + key, (e) => { e.link = Object.assign({}, e.link, { [key]: v }); if (!e.link.href && key === 'href') delete e.link; });
    const pageLinks = state.project.pages.map((p, i) => [(i === 0 ? 'index' : R.slugify(p.slug || p.name)) + '.html', 'Page: ' + p.name]);
    const anchorLinks = SC.page().sections.map((sec) => ['#' + (R.slugify(sec.name) || 'section'), 'Section: ' + sec.name]);
    root.append(group('Link',
      field('Opens', txt(link.href, setLink('href'), { placeholder: 'https://, #section, page.html, mailto:' })),
      field('Quick pick', select('', [['', 'Choose a page or section…']].concat(pageLinks, anchorLinks), (v) => { if (v) { setLink('href')(v); P.render(); } })),
      check(!!link.newTab, setLink('newTab'), 'Open in a new tab')));

    // --- Advanced
    const names = R.assignNames(R.normalizeProject(state.project));
    root.append(group('Advanced',
      check(!!el.mobileHidden, setProp(el, 'mobileHidden'), 'Hide on phones'),
      check(!!el.hidden, (v) => editEl(el, 'hidden', (e) => { e.hidden = v; }, { structure: true }), 'Hide everywhere'),
      field('Exported CSS class', h('div', { class: 'class-name' }, '.' + names.classes[el.id])),
      field('Custom CSS (applied to this element)', area(el.customCss, setProp(el, 'customCss'), { placeholder: 'filter: grayscale(1);\nmix-blend-mode: multiply;', rows: 4 }))));
  }

  // ---------------------------------------------------------------------------
  // Section panel
  // ---------------------------------------------------------------------------
  function sectionPanel(sec) {
    const s = sec.style;
    const g = s.gradient;
    const act = (label, title, a, cls) => h('button', { class: 'icon-btn ' + (cls || ''), title, onclick: () => SC.actions.sectionAction(sec.id, a) }, label);
    root.append(h('div', { class: 'panel-head' },
      h('div', { class: 'panel-kind' }, 'Section'),
      field('Section name (also its #link)', txt(sec.name, (v) => editSec(sec, 'name', (x) => { x.name = v; }, { layers: true }))),
      h('div', { class: 'panel-actions' },
        act('↑', 'Move up', 'up'), act('↓', 'Move down', 'down'), act('⧉', 'Duplicate', 'dup'), act('＋', 'Add a section below', 'add'), act('🗑', 'Delete', 'del', 'danger'))));

    root.append(group('Size',
      field('Height (px)', num(sec.height, (v) => editSec(sec, 'height', (x) => { x.height = Math.max(20, v || 20); }), { min: 20 })),
      h('p', { class: 'hint' }, 'Tip: drag the bar at the bottom of the section on the canvas.'),
      check(!!sec.sticky, (v) => editSec(sec, 'sticky', (x) => { x.sticky = v; }), 'Stick to the top when scrolling (for menus)')));

    root.append(group('Background',
      field('Colour', color(s.backgroundColor, setSecStyle(sec, 'backgroundColor'))),
      check(!!g, (on) => editSec(sec, 'gradient', (x) => {
        if (on) x.style.gradient = { from: x.style.backgroundColor || '#eef2ff', to: '#fdf2f8', angle: 135 }; else delete x.style.gradient;
      }, { panels: true }), 'Use a gradient'),
      g ? grid2(field('From', color(g.from, (v) => editSec(sec, 'g.from', (x) => { x.style.gradient.from = v; }))),
        field('To', color(g.to, (v) => editSec(sec, 'g.to', (x) => { x.style.gradient.to = v; })))) : null,
      g ? field('Angle', slider(g.angle == null ? 135 : g.angle, 0, 360, 5, (v) => editSec(sec, 'g.angle', (x) => { x.style.gradient.angle = v; }))) : null,
      field('Background image (URL)', txt(s.backgroundImage, setSecStyle(sec, 'backgroundImage'), { placeholder: 'https://…' })),
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn small', onclick: async () => {
          const file = await SC.pickFile();
          if (!file) return;
          try { setSecStyle(sec, 'backgroundImage', { panels: true })(await SC.api.upload(file)); } catch (err) { SC.toast(err.message, 'error'); }
        } }, '⬆ Upload'),
        s.backgroundImage ? h('button', { class: 'btn small', onclick: () => setSecStyle(sec, 'backgroundImage', { panels: true })('') }, 'Remove image') : null),
      s.backgroundImage ? [
        field('Image size', segmented(s.backgroundSize || 'cover', [['cover', 'Fill'], ['contain', 'Fit'], ['auto', 'Original']], setSecStyle(sec, 'backgroundSize', { panels: true }))),
        field('Image position', select(s.backgroundPosition || 'center', ['center', 'top', 'bottom', 'left', 'right'], setSecStyle(sec, 'backgroundPosition'))),
        check(!!s.backgroundFixed, setSecStyle(sec, 'backgroundFixed'), 'Parallax (image stays still while scrolling)')
      ] : null,
      field('Colour overlay (darkens/tints images)', color(s.overlay, setSecStyle(sec, 'overlay')))));

    root.append(group('Contents',
      sec.elements.length
        ? h('div', {}, sec.elements.slice().sort((a, b) => (b.z || 0) - (a.z || 0)).map((el) =>
          h('div', { class: 'list-row', onclick: () => SC.select({ kind: 'el', id: el.id }) }, h('span', { class: 'grow' }, el.name))))
        : h('p', { class: 'hint' }, 'Empty. Use the Add tab to put text, images and shapes here.')));
  }

  // ---------------------------------------------------------------------------
  // Page & site panel (nothing selected)
  // ---------------------------------------------------------------------------
  function pagePanel(page) {
    const st = state.project.settings;
    const isHome = state.project.pages[0] === page;
    const editPage = (key) => (v) => SC.mutate(() => { page[key] = v; }, { key: page.id + ':' + key, layers: true, pages: true });

    root.append(h('div', { class: 'panel-head' },
      h('div', { class: 'panel-kind' }, 'Page & site settings'),
      h('p', { class: 'hint', style: { margin: 0 } }, 'Click anything on the canvas to edit it. These settings apply when nothing is selected.')));

    root.append(group('This page',
      field('Page name', txt(page.name, editPage('name'))),
      isHome ? field('File name', h('div', { class: 'class-name' }, 'index.html (the first page is always the home page)'))
        : field('File name', txt(page.slug, editPage('slug'), { placeholder: R.slugify(page.name) + '  →  .html' })),
      field('Browser tab title', txt(page.title, editPage('title'), { placeholder: isHome ? st.title : page.name + ' | ' + st.title })),
      field('Search description', area(page.description, editPage('description'), { rows: 3, placeholder: st.description || 'Shown by Google under the title' }))));

    root.append(group('Site',
      field('Site title', txt(st.title, (v) => editSite('title', (p) => { p.settings.title = v; }))),
      field('Description', area(st.description, (v) => editSite('description', (p) => { p.settings.description = v; }), { rows: 3 })),
      grid2(
        field('Language', txt(st.lang, (v) => editSite('lang', (p) => { p.settings.lang = v; }), { placeholder: 'en' })),
        field('Canvas width', num(st.canvasWidth, (v) => editSite('cw', (p) => { p.settings.canvasWidth = SC.clamp(v || 1200, 320, 3000); }, { structure: true }), { min: 320, step: 10 }))),
      field('Favicon URL', txt(st.favicon, (v) => editSite('favicon', (p) => { p.settings.favicon = v; }), { placeholder: 'https://…/icon.png' }))));

    root.append(group('Brand',
      field('Default font', select(st.defaultFont, R.FONT_NAMES, (v) => editSite('font', (p) => { p.settings.defaultFont = v; }, { structure: true }))),
      field('Default text colour', color(st.textColor, (v) => editSite('textColor', (p) => { p.settings.textColor = v; }, { structure: true }))),
      field('Page background', color(st.pageBackground, (v) => editSite('pageBg', (p) => { p.settings.pageBackground = v; }, { structure: true }))),
      field('Brand colours (shown first in every colour picker)', h('div', {},
        (st.palette || []).map((c, i) => h('div', { class: 'color-ctl', style: { marginBottom: '6px' } },
          color(c, (v) => editSite('pal' + i, (p) => { p.settings.palette[i] = v || '#000000'; })),
          h('button', { class: 'mini-btn', title: 'Remove', onclick: () => editSite('palx', (p) => { p.settings.palette.splice(i, 1); }, { panels: true }) }, '✕'))),
        h('button', { class: 'btn small', onclick: () => editSite('pal+', (p) => { p.settings.palette.push('#6366f1'); }, { panels: true }) }, '+ Add colour')))));

    root.append(group('Custom code',
      field('Custom CSS (added to styles.css)', area(st.customCss, (v) => editSite('css', (p) => { p.settings.customCss = v; }), { rows: 6, placeholder: '.hero-title {\n  text-shadow: 0 2px 8px rgba(0,0,0,.2);\n}' })),
      field('Custom JavaScript (added to script.js)', area(st.customJs, (v) => editSite('js', (p) => { p.settings.customJs = v; }), { rows: 6, placeholder: "document.querySelector('.hero-primary-button')\n  .addEventListener('click', () => alert('Hi!'));" })),
      h('p', { class: 'hint' }, 'Use the class names shown under Advanced on any element. Custom code runs in Preview and on the exported site.')));
  }
})(window.SC);
