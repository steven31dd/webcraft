/*
 * The design canvas: renders the current page with the shared renderer and
 * handles direct manipulation (select, move, resize, rotate, inline text
 * editing, section resizing, smart snapping guides).
 */
window.SC = window.SC || {};
(function (SC) {
  'use strict';
  const R = window.SiteRenderer;
  const h = SC.h;
  const state = SC.state;
  const stage = document.getElementById('stage');
  const sizer = document.getElementById('canvas-sizer');
  const canvas = document.getElementById('canvas');
  const C = SC.canvas = {};

  const settings = () => state.project.settings;
  const nodeFor = (id) => canvas.querySelector('.sc-el[data-id="' + id + '"]');
  const sectionNodeFor = (id) => canvas.querySelector('.sc-section[data-id="' + id + '"]');
  const styleText = (decls) => R.declsToInline(decls);
  C.nodeFor = nodeFor;
  C.sectionNodeFor = sectionNodeFor;

  // ---------------------------------------------------------------------------
  // Rendering
  // ---------------------------------------------------------------------------
  C.render = function () {
    const page = SC.page();
    const st = settings();
    canvas.style.width = st.canvasWidth + 'px';
    canvas.style.fontFamily = R.fontStack(st.defaultFont);
    canvas.style.color = st.textColor || '#0f172a';
    canvas.style.background = st.pageBackground || '#fff';
    canvas.innerHTML = '';
    page.sections.forEach((sec, i) => canvas.append(sectionNode(sec, i, page.sections.length)));
    if (!page.sections.length) {
      canvas.append(h('div', { class: 'sc-empty' },
        h('p', {}, 'This page is empty.'),
        h('button', { class: 'btn primary', onclick: () => SC.actions.addSection(null, 0) }, '+ Add a blank section'),
        h('button', { class: 'btn', onclick: () => SC.left.show('blocks') }, 'Browse ready-made blocks')));
    }
    canvas.querySelectorAll('.sc-el.sc-type-text').forEach((w) => {
      const f = SC.findElement(w.dataset.id);
      if (f) fitText(w, f.el);
    });
    C.applyZoom();
    C.updateSelection();
  };

  function sectionNode(sec, index, total) {
    const node = h('div', { class: 'sc-section', 'data-id': sec.id });
    node.style.cssText = styleText(R.sectionDecls(sec, { editor: true }));
    const inner = h('div', { class: 'sc-section-inner' });
    sec.elements.filter((e) => !e.hidden).forEach((el) => inner.append(elementNode(el)));
    const bar = (icon, title, act, disabled) => h('button', { 'data-sec-action': act, title, disabled }, icon);
    node.append(inner,
      h('div', { class: 'sc-section-bar' },
        h('span', { class: 'sc-section-name' }, (sec.sticky ? '📌 ' : '') + (sec.name || 'Section')),
        bar('↑', 'Move section up', 'up', index === 0),
        bar('↓', 'Move section down', 'down', index === total - 1),
        bar('⧉', 'Duplicate section', 'dup'),
        bar('🗑', 'Delete section', 'del')),
      h('div', { class: 'sc-section-resize', 'data-section-resize': sec.id, title: 'Drag to change the section height' }),
      h('button', { class: 'sc-add-section', 'data-sec-action': 'add', title: 'Add a section below' }, '+ Add section'));
    return node;
  }

  function elementNode(el) {
    const w = h('div', { class: 'sc-el sc-type-' + el.type + (el.locked ? ' is-locked' : ''), 'data-id': el.id });
    C.applyBox(w, el);
    w.innerHTML = R.renderElement(el, { editor: true });
    return w;
  }

  C.applyBox = function (w, el) {
    if (!w) return;
    w.style.left = el.x + 'px';
    w.style.top = el.y + 'px';
    w.style.width = el.w + 'px';
    w.style.height = el.h + 'px';
    w.style.zIndex = el.z || 1;
    w.style.transform = el.rotate ? 'rotate(' + el.rotate + 'deg)' : '';
    const badge = w.querySelector('.sc-size-badge');
    if (badge) badge.textContent = Math.round(el.w) + ' × ' + Math.round(el.h) + (el.rotate ? '  ' + el.rotate + '°' : '');
  };
  C.updateBox = (el) => C.applyBox(nodeFor(el.id), el);

  /** Text boxes grow and shrink with their content, like in Canva. */
  function fitText(w, el) {
    const node = w.firstElementChild;
    if (!node || !w.isConnected) return;
    const prev = node.style.minHeight;
    node.style.minHeight = '0';
    const height = Math.ceil(node.offsetHeight);
    node.style.minHeight = prev;
    if (height > 0 && height !== el.h) {
      el.h = height;
      w.style.height = height + 'px';
      const badge = w.querySelector('.sc-size-badge');
      if (badge) badge.textContent = Math.round(el.w) + ' × ' + height;
    }
  }
  C.fitText = fitText;

  C.renderElement = function (id) {
    const f = SC.findElement(id);
    const old = nodeFor(id);
    if (!f || !old) { C.render(); return; }
    if (state.editingId === id) return; // never clobber text that is being typed
    const node = elementNode(f.el);
    old.replaceWith(node);
    if (f.el.type === 'text') fitText(node, f.el);
    C.updateSelection();
  };

  C.renderSection = function (id) {
    const page = SC.page();
    const index = page.sections.findIndex((s) => s.id === id);
    const old = sectionNodeFor(id);
    if (index < 0 || !old) { C.render(); return; }
    old.replaceWith(sectionNode(page.sections[index], index, page.sections.length));
    C.applyZoom();
    C.updateSelection();
  };

  C.updateSelection = function () {
    canvas.querySelectorAll('.is-selected').forEach((n) => n.classList.remove('is-selected'));
    canvas.querySelectorAll('.sc-handles').forEach((n) => n.remove());
    const sel = state.sel;
    if (!sel) return;
    if (sel.kind === 'section') {
      const n = sectionNodeFor(sel.id);
      if (n) n.classList.add('is-selected');
      return;
    }
    const w = nodeFor(sel.id);
    const f = SC.findElement(sel.id);
    if (!w || !f) return;
    w.classList.add('is-selected');
    if (f.el.locked || state.editingId === f.el.id) return;
    const dirs = f.el.type === 'text' ? ['nw', 'ne', 'se', 'sw', 'e', 'w'] : ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
    w.append(h('div', { class: 'sc-handles' },
      dirs.map((d) => h('div', { class: 'sc-handle h-' + d, 'data-handle': d })),
      h('div', { class: 'sc-handle sc-rotate', 'data-handle': 'rotate', title: 'Rotate (Shift snaps to 15°)' }),
      h('div', { class: 'sc-size-badge' }, Math.round(f.el.w) + ' × ' + Math.round(f.el.h))));
  };

  // ---------------------------------------------------------------------------
  // Zoom
  // ---------------------------------------------------------------------------
  C.applyZoom = function () {
    const z = state.zoom;
    canvas.style.transform = 'scale(' + z + ')';
    canvas.style.setProperty('--inv', String(1 / z));
    sizer.style.width = settings().canvasWidth * z + 'px';
    sizer.style.height = canvas.offsetHeight * z + 'px';
    const label = document.getElementById('zoom-label');
    if (label) label.textContent = Math.round(z * 100) + '%';
  };
  C.setZoom = (z) => { state.zoom = SC.clamp(z, 0.1, 3); C.applyZoom(); };
  C.fit = function () {
    const style = getComputedStyle(stage);
    const avail = stage.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    C.setZoom(Math.min(1, avail / settings().canvasWidth));
  };

  /** Where new elements should go: the selected section, or the one in view. */
  C.targetSection = function () {
    const page = SC.page();
    if (state.sel) {
      if (state.sel.kind === 'section') return SC.findSection(state.sel.id);
      const f = SC.findElement(state.sel.id);
      if (f) return f.section;
    }
    const mid = stage.getBoundingClientRect().top + stage.clientHeight / 2;
    let best = page.sections[0] || null;
    let bestDist = Infinity;
    page.sections.forEach((s) => {
      const r = sectionNodeFor(s.id).getBoundingClientRect();
      const dist = mid < r.top ? r.top - mid : mid > r.bottom ? mid - r.bottom : 0;
      if (dist < bestDist) { bestDist = dist; best = s; }
    });
    return best;
  };

  /** Model-space y coordinate at the middle of the visible part of a section. */
  C.visibleCenterY = function (section) {
    const r = sectionNodeFor(section.id).getBoundingClientRect();
    const sr = stage.getBoundingClientRect();
    const top = Math.max(r.top, sr.top);
    const bottom = Math.min(r.bottom, sr.bottom);
    const mid = bottom > top ? (top + bottom) / 2 : r.top + r.height / 2;
    return (mid - r.top) / state.zoom;
  };

  // ---------------------------------------------------------------------------
  // Pointer interactions
  // ---------------------------------------------------------------------------
  function drag(e, onMove, onEnd) {
    e.preventDefault();
    const move = (ev) => onMove(ev);
    const up = (ev) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (onEnd) onEnd(ev);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  stage.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest('[data-sec-action], .sc-empty')) return;
    const editing = state.editingId && nodeFor(state.editingId);
    if (editing && editing.contains(e.target) && !e.target.closest('[data-handle]')) return; // move the caret
    if (state.editingId) C.stopEditing();
    const active = document.activeElement;
    if (active && active.matches && active.matches('input, textarea, select')) active.blur();
    SC.closePopover();

    const resize = e.target.closest('[data-section-resize]');
    if (resize) { SC.select({ kind: 'section', id: resize.dataset.sectionResize }); startSectionResize(e, resize.dataset.sectionResize); return; }

    const handle = e.target.closest('[data-handle]');
    if (handle) {
      const f = SC.findElement(handle.closest('.sc-el').dataset.id);
      if (!f) return;
      if (handle.dataset.handle === 'rotate') startRotate(e, f);
      else startResize(e, f, handle.dataset.handle);
      return;
    }

    const w = e.target.closest('.sc-el');
    if (w) {
      const f = SC.findElement(w.dataset.id);
      if (!f) return;
      SC.select({ kind: 'el', id: f.el.id });
      if (!f.el.locked) startMove(e, f);
      return;
    }
    const sec = e.target.closest('.sc-section');
    if (sec) { SC.select({ kind: 'section', id: sec.dataset.id }); return; }
    SC.select(null);
  });

  stage.addEventListener('dblclick', (e) => {
    const w = e.target.closest('.sc-el');
    if (w) C.startEditing(w.dataset.id);
  });

  canvas.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-sec-action]');
    if (!btn) return;
    const sec = btn.closest('.sc-section');
    SC.actions.sectionAction(sec.dataset.id, btn.dataset.secAction);
  });

  // ---- Move -----------------------------------------------------------------
  function startMove(e, f) {
    const el = f.el;
    const sx = e.clientX;
    const sy = e.clientY;
    const ox = el.x;
    const oy = el.y;
    const snap = SC.snapshot();
    const inner = sectionNodeFor(f.section.id).querySelector('.sc-section-inner');
    const others = f.section.elements.filter((o) => o !== el && !o.hidden);
    let moved = false;

    drag(e, (ev) => {
      if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return;
      moved = true;
      let x = ox + (ev.clientX - sx) / state.zoom;
      let y = oy + (ev.clientY - sy) / state.zoom;
      let guides = [];
      if (!ev.altKey) {
        const r = snapBox(x, y, el.w, el.h, others, f.section.height);
        x = r.x; y = r.y; guides = r.guides;
      }
      el.x = Math.round(x);
      el.y = Math.round(y);
      C.updateBox(el);
      drawGuides(inner, guides);
    }, (ev) => {
      clearGuides();
      if (!moved) return;
      moveAcrossSections(ev, f);
      SC.pushHistory(snap);
      SC.emit('change', { structure: true });
    });
  }

  /** Dropping an element over another section moves it there. */
  function moveAcrossSections(ev, f) {
    const target = document.elementsFromPoint(ev.clientX, ev.clientY).find((n) => n.classList && n.classList.contains('sc-section'));
    if (!target || target.dataset.id === f.section.id) return;
    const dest = SC.findSection(target.dataset.id);
    if (!dest) return;
    const from = sectionNodeFor(f.section.id).getBoundingClientRect();
    const to = target.getBoundingClientRect();
    f.el.y = Math.round(f.el.y + (from.top - to.top) / state.zoom);
    f.section.elements.splice(f.section.elements.indexOf(f.el), 1);
    f.el.z = SC.maxZ(dest) + 1;
    dest.elements.push(f.el);
  }

  /** Snap a box to the canvas centre/edges and to the other elements. */
  function snapBox(x, y, w, h, others, sectionHeight) {
    const t = 6 / state.zoom;
    const cw = settings().canvasWidth;
    const xs = [0, cw / 2, cw];
    const ys = [0, sectionHeight / 2, sectionHeight];
    others.forEach((o) => { xs.push(o.x, o.x + o.w / 2, o.x + o.w); ys.push(o.y, o.y + o.h / 2, o.y + o.h); });
    const best = (targets, edges) => {
      let r = null;
      targets.forEach((tv) => edges.forEach((ev) => {
        const d = Math.abs(tv - ev);
        if (d <= t && (!r || d < r.d)) r = { d, delta: tv - ev, line: tv };
      }));
      return r;
    };
    const bx = best(xs, [x, x + w / 2, x + w]);
    const by = best(ys, [y, y + h / 2, y + h]);
    const guides = [];
    if (bx) { x += bx.delta; guides.push({ axis: 'x', pos: bx.line }); }
    if (by) { y += by.delta; guides.push({ axis: 'y', pos: by.line }); }
    return { x, y, guides };
  }

  function drawGuides(inner, guides) {
    clearGuides();
    guides.forEach((g) => inner.append(h('div', {
      class: 'sc-guide ' + (g.axis === 'x' ? 'v' : 'h'),
      style: g.axis === 'x' ? { left: g.pos + 'px' } : { top: g.pos + 'px' }
    })));
  }
  function clearGuides() { canvas.querySelectorAll('.sc-guide').forEach((n) => n.remove()); }

  // ---- Resize ---------------------------------------------------------------
  function startResize(e, f, dir) {
    const el = f.el;
    const s0 = { x: el.x, y: el.y, w: el.w, h: el.h, fs: el.style.fontSize || 16 };
    const sx = e.clientX;
    const sy = e.clientY;
    const rad = (el.rotate || 0) * Math.PI / 180;
    const snap = SC.snapshot();
    const isText = el.type === 'text';
    const corner = dir.length === 2;
    let changed = false;

    drag(e, (ev) => {
      changed = true;
      const gx = (ev.clientX - sx) / state.zoom;
      const gy = (ev.clientY - sy) / state.zoom;
      // Project the pointer movement onto the element's own (rotated) axes.
      const dx = gx * Math.cos(rad) + gy * Math.sin(rad);
      const dy = -gx * Math.sin(rad) + gy * Math.cos(rad);
      let w = s0.w;
      let hgt = s0.h;
      if (dir.includes('e')) w = s0.w + dx;
      if (dir.includes('w')) w = s0.w - dx;
      if (dir.includes('s')) hgt = s0.h + dy;
      if (dir.includes('n')) hgt = s0.h - dy;
      const keepRatio = corner && (ev.shiftKey || el.type === 'image' || isText);
      if (keepRatio) {
        const ratio = s0.w / s0.h;
        if (Math.abs(w / s0.w - 1) > Math.abs(hgt / s0.h - 1)) hgt = w / ratio; else w = hgt * ratio;
      }
      w = Math.max(8, Math.round(w));
      hgt = Math.max(4, Math.round(hgt));
      el.w = w;
      if (!isText) el.h = hgt;
      el.x = dir.includes('w') ? Math.round(s0.x + s0.w - w) : s0.x;
      el.y = dir.includes('n') && !isText ? Math.round(s0.y + s0.h - hgt) : s0.y;
      if (isText) {
        // Corner handles scale the text, side handles reflow it.
        if (corner) el.style.fontSize = Math.max(6, Math.round(s0.fs * w / s0.w));
        C.renderElement(el.id);
      } else {
        C.updateBox(el);
      }
    }, () => {
      if (!changed) return;
      SC.pushHistory(snap);
      SC.emit('change', { panels: true, only: el.id });
    });
  }

  // ---- Rotate ---------------------------------------------------------------
  function startRotate(e, f) {
    const el = f.el;
    const r = nodeFor(el.id).getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const snap = SC.snapshot();
    let changed = false;
    drag(e, (ev) => {
      changed = true;
      let a = Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180 / Math.PI - 90;
      // handle sits below the element, so pointing down is 0°
      if (ev.shiftKey) a = Math.round(a / 15) * 15;
      else {
        const near = Math.round(a / 90) * 90;
        if (Math.abs(a - near) < 4) a = near;
      }
      a = ((Math.round(a) % 360) + 540) % 360 - 180;
      el.rotate = a === -180 ? 180 : a;
      C.updateBox(el);
    }, () => {
      if (!changed) return;
      SC.pushHistory(snap);
      SC.emit('change', { panels: true, only: el.id });
    });
  }

  // ---- Section height -------------------------------------------------------
  function startSectionResize(e, id) {
    const sec = SC.findSection(id);
    const node = sectionNodeFor(id);
    const sy = e.clientY;
    const h0 = sec.height;
    const snap = SC.snapshot();
    let changed = false;
    drag(e, (ev) => {
      changed = true;
      sec.height = Math.max(20, Math.round(h0 + (ev.clientY - sy) / state.zoom));
      node.style.height = sec.height + 'px';
      C.applyZoom();
    }, () => {
      if (!changed) return;
      SC.pushHistory(snap);
      SC.emit('change', { panels: true, section: id });
    });
  }

  // ---------------------------------------------------------------------------
  // Inline text editing
  // ---------------------------------------------------------------------------
  C.startEditing = function (id) {
    const f = SC.findElement(id);
    if (!f || f.el.locked || (f.el.type !== 'text' && f.el.type !== 'button')) return;
    SC.select({ kind: 'el', id });
    const w = nodeFor(id);
    const node = w.firstElementChild;
    state.editingId = id;
    w.classList.add('is-editing');
    w.querySelectorAll('.sc-handles').forEach((n) => n.remove());
    node.contentEditable = 'true';
    node.spellcheck = true;
    node.focus();
    const range = document.createRange();
    range.selectNodeContents(node);
    const s = window.getSelection();
    s.removeAllRanges();
    s.addRange(range);

    node.addEventListener('input', () => { if (f.el.type === 'text') fitText(w, f.el); });
    node.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') { ev.preventDefault(); node.blur(); return; }
      if (ev.key === 'Enter') {
        ev.preventDefault();
        if (f.el.type === 'button') node.blur();
        else document.execCommand('insertLineBreak');
      }
    });
    node.addEventListener('paste', (ev) => {
      ev.preventDefault();
      const textValue = (ev.clipboardData || window.clipboardData).getData('text/plain');
      document.execCommand('insertText', false, textValue);
    });
    node.addEventListener('blur', () => C.stopEditing(), { once: true });
    SC.emit('editing');
  };

  C.stopEditing = function () {
    const id = state.editingId;
    if (!id) return;
    state.editingId = null;
    const w = nodeFor(id);
    const f = SC.findElement(id);
    if (!w || !f) return;
    const node = w.firstElementChild;
    node.contentEditable = 'false';
    w.classList.remove('is-editing');
    window.getSelection().removeAllRanges();
    const empty = f.el.type === 'text' && !node.textContent.trim() && !node.querySelector('img');
    if (empty) { SC.actions.deleteElement(id); return; }
    const value = f.el.type === 'button' ? node.textContent.trim() || 'Button' : SC.cleanHtml(node.innerHTML);
    if (value !== f.el.content) SC.mutate(() => { f.el.content = value; }, { only: id, panels: true });
    else { C.updateSelection(); SC.emit('editing'); }
  };

  /** Mini-render of sections, used for block and template thumbnails. */
  C.thumbnail = function (sections, width, canvasWidth) {
    const cw = canvasWidth || 1200;
    const scale = width / cw;
    const inner = h('div', { class: 'sc-thumb-inner', style: { width: cw + 'px', transform: 'scale(' + scale + ')', fontFamily: R.fontStack('Inter') } });
    let total = 0;
    sections.forEach((sec) => {
      const n = h('div', { class: 'sc-section' });
      n.style.cssText = styleText(R.sectionDecls(sec, { editor: true }));
      const i = h('div', { class: 'sc-section-inner' });
      sec.elements.filter((e) => !e.hidden).forEach((el) => i.append(elementNode(el)));
      n.append(i);
      inner.append(n);
      total += sec.height;
    });
    return h('div', { class: 'sc-thumb', style: { height: Math.round(total * scale) + 'px' } }, inner);
  };

  window.addEventListener('resize', () => C.applyZoom());
  if (document.fonts) document.fonts.addEventListener('loadingdone', () => { if (state.project && !state.editingId) C.render(); });
})(window.SC);
