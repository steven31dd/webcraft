/* Small UI toolkit: DOM builder, toasts, modals, colour popover, downloads. */
window.SC = window.SC || {};
(function (SC) {
  'use strict';

  /** h('div', { class: 'x', onclick: fn }, child, 'text', [more]) */
  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    let value;
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === null || v === undefined || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else if (k === 'html') el.innerHTML = v;
        else if (k === 'value') value = v;
        else if (k === 'checked' || k === 'disabled' || k === 'selected' || k === 'open') el[k] = !!v;
        else el.setAttribute(k, v === true ? '' : v);
      }
    }
    children.flat(Infinity).forEach((c) => {
      if (c === null || c === undefined || c === false) return;
      el.append(c.nodeType ? c : document.createTextNode(String(c)));
    });
    if (value !== undefined) el.value = value;
    return el;
  }
  SC.h = h;

  SC.uid = (prefix) => (prefix || 'id') + '-' + Math.random().toString(36).slice(2, 9);
  SC.clone = (v) => JSON.parse(JSON.stringify(v));
  SC.clamp = (v, min, max) => Math.min(max, Math.max(min, v));

  SC.toast = function (message, type) {
    const t = h('div', { class: 'toast ' + (type || '') }, message);
    document.getElementById('toast-root').append(t);
    setTimeout(() => t.remove(), type === 'error' ? 5000 : 2600);
  };

  /** Open a modal. Returns { close, body }. */
  SC.modal = function ({ title, body, actions, size, onClose }) {
    const root = document.getElementById('modal-root');
    const close = () => { backdrop.remove(); document.removeEventListener('keydown', onKey, true); onClose && onClose(); };
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    const bodyEl = h('div', { class: 'modal-body' }, body);
    const box = h('div', { class: 'modal ' + (size || '') },
      h('div', { class: 'modal-head' }, h('h2', {}, title), h('button', { class: 'btn small', onclick: close, 'aria-label': 'Close' }, '✕')),
      bodyEl,
      actions && actions.length ? h('div', { class: 'modal-foot' }, actions) : null);
    const backdrop = h('div', { class: 'modal-backdrop', onmousedown: (e) => { if (e.target === backdrop) close(); } }, box);
    root.append(backdrop);
    document.addEventListener('keydown', onKey, true);
    return { close, body: bodyEl, box };
  };

  SC.confirm = function (message, okLabel) {
    return new Promise((resolve) => {
      let answered = false;
      const m = SC.modal({
        title: 'Are you sure?',
        body: h('p', { style: { margin: 0 } }, message),
        onClose: () => { if (!answered) resolve(false); },
        actions: [
          h('button', { class: 'btn', onclick: () => m.close() }, 'Cancel'),
          h('button', { class: 'btn primary', onclick: () => { answered = true; m.close(); resolve(true); } }, okLabel || 'OK')
        ]
      });
    });
  };

  SC.download = function (blobOrText, filename, type) {
    const blob = blobOrText instanceof Blob ? blobOrText : new Blob([blobOrText], { type: type || 'text/plain' });
    const a = h('a', { href: URL.createObjectURL(blob), download: filename });
    document.body.append(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  };

  SC.readFileAsDataUrl = (file) => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });

  /** Ask the user to choose a file. */
  SC.pickFile = function (inputId) {
    return new Promise((resolve) => {
      const input = document.getElementById(inputId || 'file-input');
      input.value = '';
      input.onchange = () => resolve(input.files[0] || null);
      input.click();
    });
  };

  // ---------------------------------------------------------------------------
  // Colour popover (document palette + picker + free text such as rgba())
  // ---------------------------------------------------------------------------
  const BASE_COLORS = ['#000000', '#ffffff', '#0f172a', '#475569', '#94a3b8', '#e2e8f0', '#f8fafc',
    '#ef4444', '#f97316', '#f59e0b', '#22c55e', '#14b8a6', '#06b6d4', '#3b82f6',
    '#6366f1', '#8b5cf6', '#a855f7', '#ec4899', '#f43f5e', '#fde68a', '#bbf7d0'];

  let openPopover = null;
  function closePopover() { if (openPopover) { openPopover.remove(); openPopover = null; } }
  document.addEventListener('pointerdown', (e) => {
    if (openPopover && !openPopover.contains(e.target) && !e.target.closest('.swatch-btn')) closePopover();
  });

  function toHex(c) {
    if (/^#[0-9a-f]{6}$/i.test(c)) return c;
    if (/^#[0-9a-f]{3}$/i.test(c)) return '#' + c.slice(1).split('').map((x) => x + x).join('');
    const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c || '');
    if (m) return '#' + [m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, '0')).join('');
    return '#000000';
  }

  /** A colour control: swatch button + text input. onChange(value or '') */
  SC.colorControl = function (value, onChange, opts) {
    opts = opts || {};
    const fill = h('i');
    const text = h('input', { type: 'text', value: value || '', placeholder: opts.placeholder || 'none', spellcheck: 'false' });
    const paint = (v) => { fill.style.background = v || 'transparent'; };
    const set = (v, fromText) => { paint(v); if (!fromText) text.value = v; onChange(v); };
    text.addEventListener('input', () => set(text.value.trim(), true));
    paint(value);

    const btn = h('button', {
      type: 'button',
      class: 'swatch-btn',
      title: 'Pick a colour',
      onclick: () => {
        if (openPopover) { closePopover(); return; }
        const palette = (SC.state.project && SC.state.project.settings.palette) || [];
        const sw = (c) => h('button', { type: 'button', title: c, style: { background: c }, onclick: () => set(c) });
        const picker = h('input', { type: 'color', value: toHex(text.value), oninput: (e) => set(e.target.value) });
        const pop = h('div', { class: 'popover' },
          palette.length ? [h('h4', {}, 'Brand colours'), h('div', { class: 'swatches' }, palette.map(sw))] : null,
          h('h4', {}, 'Colours'), h('div', { class: 'swatches' }, BASE_COLORS.map(sw)),
          h('h4', {}, 'Custom'), picker,
          h('div', { class: 'btn-row' },
            h('button', { type: 'button', class: 'btn small', onclick: () => { set(''); closePopover(); } }, opts.clearLabel || 'None'),
            h('button', { type: 'button', class: 'btn small', onclick: () => set('rgba(255, 255, 255, 0.5)') }, 'Translucent')));
        document.getElementById('popover-root').append(pop);
        const r = btn.getBoundingClientRect();
        const pw = 236;
        const ph = pop.offsetHeight;
        pop.style.left = SC.clamp(r.left - pw - 8, 8, window.innerWidth - pw - 8) + 'px';
        pop.style.top = SC.clamp(r.top - 20, 8, window.innerHeight - ph - 8) + 'px';
        if (window.innerWidth < 860) { pop.style.left = SC.clamp(r.left, 8, window.innerWidth - pw - 8) + 'px'; pop.style.top = Math.max(8, r.top - ph - 8) + 'px'; }
        openPopover = pop;
      }
    }, fill);
    return h('div', { class: 'color-ctl' }, btn, text);
  };
  SC.closePopover = closePopover;

  /** Remove scripts and event handlers from rich text typed in the editor. */
  SC.cleanHtml = function (html) {
    const t = document.createElement('template');
    t.innerHTML = html;
    t.content.querySelectorAll('script, style, iframe, object, embed, link, meta').forEach((n) => n.remove());
    t.content.querySelectorAll('*').forEach((n) => {
      [...n.attributes].forEach((a) => {
        if (/^on/i.test(a.name) || (/^(href|src)$/i.test(a.name) && /^\s*javascript:/i.test(a.value))) n.removeAttribute(a.name);
      });
    });
    return t.innerHTML.replace(/(<br\s*\/?>)+$/i, '').trim();
  };
})(window.SC);
