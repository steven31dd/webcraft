/*
 * SiteCraft renderer
 * ------------------
 * Turns a project document (plain JSON) into clean, human-readable
 * HTML, CSS and JavaScript files.
 *
 * This one file is shared by the browser editor (for the live canvas and
 * the preview) and by the Node server (for exporting to disk), so what you
 * see in the editor is exactly what gets deployed.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SiteRenderer = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // Constants
  // ---------------------------------------------------------------------------

  // Google Fonts: [fallback family, axis spec requested from Google]
  const GOOGLE_FONTS = {
    'Inter': ['sans-serif', 'wght@400;500;600;700;800'],
    'Poppins': ['sans-serif', 'wght@400;500;600;700;800'],
    'Montserrat': ['sans-serif', 'wght@400;500;600;700;800'],
    'DM Sans': ['sans-serif', 'wght@400;500;600;700'],
    'Space Grotesk': ['sans-serif', 'wght@400;500;600;700'],
    'Roboto': ['sans-serif', 'wght@400;500;700'],
    'Bebas Neue': ['sans-serif', ''],
    'Playfair Display': ['serif', 'wght@400;600;700;800'],
    'Lora': ['serif', 'wght@400;500;600;700'],
    'DM Serif Display': ['serif', ''],
    'Merriweather': ['serif', 'wght@400;700'],
    'Caveat': ['cursive', 'wght@400;700'],
    'JetBrains Mono': ['monospace', 'wght@400;700']
  };

  const SYSTEM_FONTS = {
    'System UI': 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    'Georgia': 'Georgia, "Times New Roman", serif',
    'Arial': 'Arial, Helvetica, sans-serif',
    'Courier': '"Courier New", Courier, monospace'
  };

  const FONT_NAMES = Object.keys(GOOGLE_FONTS).concat(Object.keys(SYSTEM_FONTS));

  const SHADOWS = {
    none: 'none',
    soft: '0 4px 14px rgba(15, 23, 42, 0.08)',
    medium: '0 12px 32px rgba(15, 23, 42, 0.14)',
    strong: '0 24px 60px rgba(15, 23, 42, 0.28)',
    glow: '0 0 32px rgba(99, 102, 241, 0.55)'
  };

  const CLIP_PATHS = {
    triangle: 'polygon(50% 0%, 100% 100%, 0% 100%)',
    diamond: 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)',
    hexagon: 'polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)',
    star: 'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)',
    arrow: 'polygon(0% 30%, 60% 30%, 60% 0%, 100% 50%, 60% 100%, 60% 70%, 0% 70%)'
  };

  const SHAPES = ['rect', 'ellipse'].concat(Object.keys(CLIP_PATHS));
  const ANIMATIONS = ['none', 'fade-in', 'slide-up', 'slide-down', 'slide-left', 'slide-right', 'zoom-in'];
  const TEXT_TAGS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p'];
  const ELEMENT_TYPES = ['text', 'button', 'image', 'shape', 'video', 'html'];
  const MOBILE_BREAKPOINT = 767;

  // ---------------------------------------------------------------------------
  // Small helpers
  // ---------------------------------------------------------------------------

  function fontStack(name) {
    if (!name) return null;
    if (SYSTEM_FONTS[name]) return SYSTEM_FONTS[name];
    const fallback = GOOGLE_FONTS[name] ? GOOGLE_FONTS[name][0] : 'sans-serif';
    return '"' + String(name).replace(/["\\]/g, '') + '", ' + fallback;
  }

  function googleFontsHref(names) {
    const families = Array.from(new Set(names)).filter((n) => GOOGLE_FONTS[n]).sort();
    if (!families.length) return null;
    const params = families.map((f) => {
      const axes = GOOGLE_FONTS[f][1];
      return 'family=' + f.replace(/ /g, '+') + (axes ? ':' + axes : '');
    });
    return 'https://fonts.googleapis.com/css2?' + params.join('&') + '&display=swap';
  }

  function slugify(value) {
    return String(value || '')
      .toLowerCase()
      .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40)
      .replace(/-+$/, '');
  }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/"/g, '&quot;')
      .replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function round(n, digits) {
    const f = Math.pow(10, digits == null ? 2 : digits);
    return Math.round(Number(n) * f) / f;
  }

  function pct(ratio) { return round(ratio * 100, 3) + '%'; }
  function safeComment(text) { return String(text || '').replace(/\*\//g, '* /').replace(/\s+/g, ' '); }
  function safeHtmlComment(text) { return String(text || '').replace(/--/g, '- -').replace(/\s+/g, ' '); }
  function clone(value) { return JSON.parse(JSON.stringify(value)); }

  function gradientCss(g) {
    if (!g || !g.from || !g.to) return null;
    return 'linear-gradient(' + (g.angle == null ? 135 : g.angle) + 'deg, ' + g.from + ', ' + g.to + ')';
  }

  function hasHover(s) {
    return !!(s && (s.hoverBg || s.hoverColor || s.hoverShadow || (s.hoverScale && Number(s.hoverScale) !== 1)));
  }

  function hasAnimation(el) { return !!(el.animation && el.animation !== 'none'); }

  /** Parse "prop: value; prop: value" (as typed by the user) into pairs. */
  function parseDeclarations(css) {
    const out = [];
    let depth = 0;
    let buf = '';
    const push = (chunk) => {
      const i = chunk.indexOf(':');
      if (i <= 0) return;
      const prop = chunk.slice(0, i).trim().toLowerCase();
      const value = chunk.slice(i + 1).trim().replace(/[{}<>]/g, '');
      if (prop && value && /^-{0,2}[a-z][a-z0-9-]*$/.test(prop)) out.push([prop, value]);
    };
    for (const ch of String(css || '')) {
      if (ch === '(') depth++;
      if (ch === ')') depth = Math.max(0, depth - 1);
      if ((ch === ';' || ch === '\n') && depth === 0) { push(buf); buf = ''; } else buf += ch;
    }
    push(buf);
    return out;
  }

  function videoEmbedUrl(url) {
    const u = String(url || '');
    let m = u.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
    if (m) return 'https://www.youtube-nocookie.com/embed/' + m[1];
    m = u.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    if (m) return 'https://player.vimeo.com/video/' + m[1];
    return u;
  }

  // ---------------------------------------------------------------------------
  // Normalising (fills in defaults so older / hand-written files still work)
  // ---------------------------------------------------------------------------

  function normalizeProject(input) {
    const p = clone(input || {});
    p.name = p.name || 'Untitled site';
    p.settings = Object.assign({
      title: p.name,
      description: '',
      lang: 'en',
      canvasWidth: 1200,
      defaultFont: 'Inter',
      textColor: '#0f172a',
      pageBackground: '#ffffff',
      palette: ['#0f172a', '#6366f1', '#ec4899', '#f8fafc', '#ffffff'],
      favicon: '',
      customCss: '',
      customJs: ''
    }, p.settings || {});
    p.settings.canvasWidth = Math.max(320, Math.min(3000, Number(p.settings.canvasWidth) || 1200));
    if (!Array.isArray(p.pages) || !p.pages.length) p.pages = [{ id: 'page-home', name: 'Home', sections: [] }];

    const usedSlugs = new Set();
    p.pages.forEach((page, i) => {
      let slug = i === 0 ? 'index' : (slugify(page.slug || page.name) || 'page-' + (i + 1));
      if (i > 0 && slug === 'index') slug = 'page-' + (i + 1);
      while (usedSlugs.has(slug)) slug += '-' + (i + 1);
      usedSlugs.add(slug);
      page.slug = slug;
      page.name = page.name || 'Page ' + (i + 1);
      page.sections = Array.isArray(page.sections) ? page.sections : [];
      page.sections.forEach((sec) => {
        sec.name = sec.name || 'Section';
        sec.height = Math.max(20, Number(sec.height) || 400);
        sec.style = sec.style || {};
        sec.elements = Array.isArray(sec.elements) ? sec.elements : [];
        sec.elements.forEach(normalizeElement);
      });
    });
    return p;
  }

  function normalizeElement(el) {
    el.type = ELEMENT_TYPES.indexOf(el.type) >= 0 ? el.type : 'text';
    el.name = el.name || el.type;
    ['x', 'y', 'w', 'h', 'rotate', 'z'].forEach((k) => { el[k] = Number(el[k]) || 0; });
    el.w = Math.max(1, el.w || 100);
    el.h = Math.max(1, el.h || 40);
    el.style = el.style || {};
    if ((el.type === 'text' || el.type === 'button') && !el.style.fontSize) el.style.fontSize = 16;
    return el;
  }

  // ---------------------------------------------------------------------------
  // Declarations (CSS property/value pairs) for sections and elements
  // ---------------------------------------------------------------------------

  /** Visual styling of an element (everything except its position). */
  function visualDecls(el, opts) {
    opts = opts || {};
    const s = el.style || {};
    const d = [];
    const add = (p, v) => { if (v !== undefined && v !== null && v !== '') d.push([p, String(v)]); };
    const isText = el.type === 'text' || el.type === 'button';

    if (isText) {
      add('font-family', fontStack(s.fontFamily));
      if (s.fontSize) add('font-size', s.fontSize + 'px');
      add('font-weight', s.fontWeight);
      if (s.italic) add('font-style', 'italic');
      if (s.underline) add('text-decoration', 'underline');
      else if (el.type === 'button') add('text-decoration', 'none');
      add('line-height', s.lineHeight);
      if (s.letterSpacing) add('letter-spacing', s.letterSpacing + 'px');
      if (s.textTransform && s.textTransform !== 'none') add('text-transform', s.textTransform);
      add('color', s.color);
      add('text-align', s.textAlign);
    }
    if (el.type === 'button') {
      add('display', 'flex');
      add('align-items', 'center');
      add('justify-content', { left: 'flex-start', right: 'flex-end' }[s.textAlign] || 'center');
    }

    const gradient = gradientCss(s.gradient);
    if (gradient) add('background', gradient);
    else add('background-color', s.backgroundColor);

    if (s.padding) add('padding', s.padding + 'px');
    if (Number(s.borderWidth) > 0) add('border', s.borderWidth + 'px ' + (s.borderStyle || 'solid') + ' ' + (s.borderColor || '#0f172a'));
    if (el.type === 'shape' && el.shape === 'ellipse') add('border-radius', '50%');
    else if (s.borderRadius) add('border-radius', s.borderRadius + 'px');
    if (el.type === 'shape' && CLIP_PATHS[el.shape]) add('clip-path', CLIP_PATHS[el.shape]);
    if (s.opacity !== undefined && s.opacity !== '' && Number(s.opacity) < 1) add('opacity', round(s.opacity, 2));
    if (s.boxShadow && s.boxShadow !== 'none') add('box-shadow', s.boxShadow);
    if (s.blur) add('filter', 'blur(' + s.blur + 'px)');
    if (el.type === 'image' || el.type === 'video' || el.type === 'html') add('overflow', 'hidden');
    if (!opts.editor && (el.type === 'button' || (el.link && el.link.href))) add('cursor', 'pointer');

    if (!opts.editor) {
      const transitions = [];
      if (hasHover(s)) transitions.push('background 0.25s ease', 'color 0.25s ease', 'box-shadow 0.25s ease', 'scale 0.25s ease');
      if (hasAnimation(el)) {
        const dur = el.animDuration == null ? 0.8 : el.animDuration;
        const delay = el.animDelay || 0;
        const timing = dur + 's ease ' + delay + 's';
        transitions.push('opacity ' + timing, 'translate ' + timing);
        if (!hasHover(s)) transitions.push('scale ' + timing);
      }
      if (transitions.length) add('transition', transitions.join(', '));
    }
    return d;
  }

  /** Position and size of an element inside its section (desktop layout). */
  function positionDecls(el, canvasWidth) {
    const d = [
      ['left', pct(el.x / canvasWidth)],
      ['top', round(el.y) + 'px'],
      ['width', pct(el.w / canvasWidth)],
      [el.type === 'text' ? 'min-height' : 'height', round(el.h) + 'px']
    ];
    if (el.z) d.push(['z-index', String(el.z)]);
    if (el.rotate) d.push(['transform', 'rotate(' + round(el.rotate, 1) + 'deg)']);
    // Custom properties used by the mobile layout at the end of the stylesheet.
    d.push(['--w', round(el.w) + 'px'], ['--h', round(el.h) + 'px']);
    if (el.type === 'image' || el.type === 'video') d.push(['--ratio', round(el.w) + ' / ' + round(el.h)]);
    if (el.type === 'text' || el.type === 'button') d.push(['--fs', ((el.style && el.style.fontSize) || 16) + 'px']);
    const center = el.x + el.w / 2;
    d.push(['--m-align', center < canvasWidth * 0.4 ? 'flex-start' : center > canvasWidth * 0.6 ? 'flex-end' : 'center']);
    return d;
  }

  function hoverDecls(el) {
    const s = el.style || {};
    const d = [];
    if (s.hoverBg) d.push(['background', s.hoverBg]);
    if (s.hoverColor) d.push(['color', s.hoverColor]);
    if (s.hoverShadow && s.hoverShadow !== 'none') d.push(['box-shadow', s.hoverShadow]);
    if (s.hoverScale && Number(s.hoverScale) !== 1) d.push(['scale', String(s.hoverScale)]);
    return d;
  }

  function sectionDecls(sec, opts) {
    opts = opts || {};
    const s = sec.style || {};
    const src = opts.src || ((x) => x);
    const d = [['height', round(sec.height) + 'px']];
    const layers = [];
    if (s.overlay) layers.push('linear-gradient(' + s.overlay + ', ' + s.overlay + ')');
    if (s.backgroundImage) layers.push('url("' + String(src(s.backgroundImage)).replace(/"/g, '%22') + '")');
    const gradient = gradientCss(s.gradient);
    if (gradient) layers.push(gradient);
    if (s.backgroundColor) d.push(['background-color', s.backgroundColor]);
    if (layers.length) {
      d.push(['background-image', layers.join(', ')]);
      if (s.backgroundImage) {
        d.push(['background-size', s.backgroundSize || 'cover']);
        d.push(['background-position', s.backgroundPosition || 'center']);
        d.push(['background-repeat', 'no-repeat']);
        if (s.backgroundFixed && !opts.editor) d.push(['background-attachment', 'fixed']);
      }
    }
    if (s.color) d.push(['color', s.color]);
    if (sec.sticky && !opts.editor) d.push(['position', 'sticky'], ['top', '0'], ['z-index', '100']);
    return d;
  }

  function declsToInline(decls) { return decls.map((d) => d[0] + ': ' + d[1]).join('; '); }

  // ---------------------------------------------------------------------------
  // Element markup
  // ---------------------------------------------------------------------------

  /**
   * Render one element.
   *  opts.editor    -> inline styles, no links (used by the editor canvas)
   *  opts.className -> generated class name (used by exports)
   *  opts.src       -> function that rewrites asset URLs
   */
  function renderElement(el, opts) {
    opts = opts || {};
    const editor = !!opts.editor;
    const src = opts.src || ((x) => x);
    let attrs;
    if (editor) {
      const size = el.type === 'text' ? [['min-height', '100%']] : [['width', '100%'], ['height', '100%']];
      const decls = size.concat(visualDecls(el, { editor: true }), parseDeclarations(el.customCss));
      attrs = ' style="' + esc(declsToInline(decls)) + '"';
    } else {
      const classes = ['el', 'is-' + el.type, opts.className, el.mobileHidden ? 'hide-mobile' : ''].filter(Boolean);
      attrs = ' class="' + classes.join(' ') + '"';
      if (hasAnimation(el)) attrs += ' data-animate="' + esc(el.animation) + '"';
    }
    const href = !editor && el.link && el.link.href ? el.link.href : '';
    const linkAttrs = href ? ' href="' + esc(href) + '"' + (el.link.newTab ? ' target="_blank" rel="noopener"' : '') : '';

    switch (el.type) {
      case 'text': {
        const tag = TEXT_TAGS.indexOf(el.tag) >= 0 ? el.tag : 'p';
        const content = el.content || '';
        if (href) return '<a' + attrs + linkAttrs + '><' + tag + '>' + content + '</' + tag + '></a>';
        return '<' + tag + attrs + '>' + content + '</' + tag + '>';
      }
      case 'button': {
        const label = esc(el.content || 'Button');
        if (editor) return '<a' + attrs + '>' + label + '</a>';
        return '<a' + attrs + (linkAttrs || ' href="#"') + '>' + label + '</a>';
      }
      case 'image': {
        const fit = el.fit || 'cover';
        const img = '<img src="' + esc(src(el.src || '')) + '" alt="' + esc(el.alt || '') + '"' +
          (editor ? ' draggable="false" style="object-fit: ' + esc(fit) + '"' : ' loading="lazy"') + '>';
        const tag = href ? 'a' : 'div';
        return '<' + tag + attrs + linkAttrs + '>' + img + '</' + tag + '>';
      }
      case 'shape': {
        if (href) return '<a' + attrs + linkAttrs + ' aria-label="' + esc(el.name) + '"></a>';
        return '<div' + attrs + ' aria-hidden="true"></div>';
      }
      case 'video': {
        const url = videoEmbedUrl(el.src);
        return '<div' + attrs + '><iframe src="' + esc(url) + '" title="' + esc(el.alt || el.name || 'Video') + '"' +
          ' allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"' +
          ' allowfullscreen loading="lazy"></iframe></div>';
      }
      case 'html':
        return '<div' + attrs + '>' + (el.content || '') + '</div>';
      default:
        return '';
    }
  }

  // ---------------------------------------------------------------------------
  // Whole-site build
  // ---------------------------------------------------------------------------

  /** Give every section and element a readable, unique CSS class name. */
  function assignNames(project) {
    const used = new Set(['el', 'section', 'section-inner', 'hide-mobile', 'js', 'is-visible']);
    ELEMENT_TYPES.forEach((t) => used.add('is-' + t));
    const unique = (base) => {
      let name = base;
      let i = 2;
      while (used.has(name)) name = base + '-' + i++;
      used.add(name);
      return name;
    };
    const classes = {};
    const anchors = {};
    project.pages.forEach((page) => {
      const pageAnchors = new Set();
      page.sections.forEach((sec) => {
        classes[sec.id] = unique('section-' + (slugify(sec.name) || 'block'));
        let anchor = slugify(sec.name) || 'section';
        let i = 2;
        while (pageAnchors.has(anchor)) anchor = (slugify(sec.name) || 'section') + '-' + i++;
        pageAnchors.add(anchor);
        anchors[sec.id] = anchor;
        sec.elements.forEach((el) => {
          let base = slugify(el.name) || el.type;
          if (/^[0-9]/.test(base)) base = 'el-' + base;
          classes[el.id] = unique(base);
        });
      });
    });
    return { classes, anchors };
  }

  /**
   * Reading order used for the HTML (and therefore for the stacked mobile
   * layout). Uses a recursive "XY cut": split the elements into horizontal
   * bands wherever nothing overlaps vertically, then split each band into
   * columns, and so on. A two-column hero therefore reads left column first,
   * and a row of three cards reads card by card.
   */
  function readingOrder(items) {
    if (items.length <= 1) return items.slice();
    const cut = (list, start, end) => {
      const sorted = list.slice().sort((a, b) => start(a) - start(b));
      const groups = [];
      let current = [];
      let reach = -Infinity;
      sorted.forEach((e) => {
        if (current.length && start(e) >= reach - 1) { groups.push(current); current = []; reach = -Infinity; }
        current.push(e);
        reach = Math.max(reach, end(e));
      });
      groups.push(current);
      return groups;
    };
    const rows = cut(items, (e) => e.y, (e) => e.y + e.h);
    if (rows.length > 1) return [].concat(...rows.map(readingOrder));
    const cols = cut(items, (e) => e.x, (e) => e.x + e.w);
    if (cols.length > 1) return [].concat(...cols.map(readingOrder));
    return items.slice().sort((a, b) => (a.y - b.y) || (a.x - b.x));
  }

  function visibleElements(sec) {
    const shown = sec.elements.filter((e) => !e.hidden);
    const mobile = shown.filter((e) => !e.mobileHidden);
    const desktopOnly = shown.filter((e) => e.mobileHidden).sort((a, b) => (a.y - b.y) || (a.x - b.x));
    return readingOrder(mobile).concat(desktopOnly);
  }

  function usedFonts(project) {
    const fonts = [project.settings.defaultFont];
    project.pages.forEach((p) => p.sections.forEach((s) => s.elements.forEach((e) => {
      if (!e.hidden && e.style && e.style.fontFamily) fonts.push(e.style.fontFamily);
    })));
    return Array.from(new Set(fonts.filter(Boolean)));
  }

  function usesAnimations(project) {
    return project.pages.some((p) => p.sections.some((s) => s.elements.some((e) => !e.hidden && hasAnimation(e))));
  }

  function buildCss(project, names, src) {
    const st = project.settings;
    const cw = st.canvasWidth;
    const out = [];
    const rule = (selector, decls, comment, indent) => {
      const pad = indent || '';
      if (comment) out.push(pad + '/* ' + safeComment(comment) + ' */');
      if (!decls.length) return;
      out.push(pad + selector + ' {');
      decls.forEach((d) => out.push(pad + '  ' + d[0] + ': ' + d[1] + ';'));
      out.push(pad + '}', '');
    };
    const banner = (title) => out.push('/* ' + '-'.repeat(66), '   ' + safeComment(title), '   ' + '-'.repeat(66) + ' */', '');

    out.push(
      '/*',
      ' * ' + safeComment(st.title || project.name) + ' - styles.css',
      ' * Generated by SiteCraft. This file is plain CSS: edit it freely.',
      ' *',
      ' * Layout: every section is a full-width band. Elements inside it are',
      ' * positioned on a ' + cw + 'px design canvas (left/width in %, top/height in px).',
      ' * Below ' + MOBILE_BREAKPOINT + 'px wide the elements stack vertically (see the end of the file).',
      ' */',
      ''
    );

    const rootDecls = [['--canvas-width', cw + 'px'], ['--font-body', fontStack(st.defaultFont)], ['--text-color', st.textColor]];
    (st.palette || []).forEach((c, i) => rootDecls.push(['--color-' + (i + 1), c]));
    rule(':root', rootDecls, 'Design tokens (your brand palette)');

    banner('Base');
    rule('*,\n*::before,\n*::after', [['box-sizing', 'border-box']]);
    rule('html', [['scroll-behavior', 'smooth']]);
    rule('body', [
      ['margin', '0'], ['font-family', 'var(--font-body)'], ['color', 'var(--text-color)'],
      ['background', st.pageBackground || '#ffffff'], ['line-height', '1.5'], ['-webkit-font-smoothing', 'antialiased']
    ]);
    rule('a', [['color', 'inherit']]);
    rule('.section', [['position', 'relative'], ['overflow', 'hidden']], 'A full-width band of the page');
    rule('.section-inner', [['position', 'relative'], ['width', 'min(100%, var(--canvas-width))'], ['height', '100%'], ['margin', '0 auto']],
      'Centered design canvas inside each section');
    rule('.el', [['position', 'absolute'], ['margin', '0']], 'Every element on the canvas');
    rule('.el h1,\n.el h2,\n.el h3,\n.el h4,\n.el h5,\n.el h6,\n.el p', [['margin', '0'], ['font', 'inherit'], ['color', 'inherit'], ['letter-spacing', 'inherit'], ['text-transform', 'inherit']]);
    rule('.el img,\n.el iframe', [['display', 'block'], ['width', '100%'], ['height', '100%'], ['border', '0'], ['object-fit', 'cover']]);

    project.pages.forEach((page) => {
      banner('Page: ' + page.name + ' (' + page.slug + '.html)');
      page.sections.forEach((sec) => {
        rule('.' + names.classes[sec.id], sectionDecls(sec, { src }), 'Section: ' + sec.name);
        visibleElements(sec).forEach((el) => {
          const cls = names.classes[el.id];
          const decls = positionDecls(el, cw).concat(visualDecls(el), parseDeclarations(el.customCss));
          rule('.' + cls, decls, sec.name + ' > ' + el.name);
          if (el.type === 'image' && el.fit && el.fit !== 'cover') rule('.' + cls + ' img', [['object-fit', el.fit]]);
          const hover = hoverDecls(el);
          if (hover.length) rule('.' + cls + ':hover', hover);
        });
      });
    });

    if (usesAnimations(project)) {
      banner('Scroll animations (script.js adds .is-visible when an element scrolls into view)');
      rule('.js [data-animate]:not(.is-visible)', [['opacity', '0']]);
      rule('.js [data-animate="slide-up"]:not(.is-visible)', [['translate', '0 40px']]);
      rule('.js [data-animate="slide-down"]:not(.is-visible)', [['translate', '0 -40px']]);
      rule('.js [data-animate="slide-left"]:not(.is-visible)', [['translate', '40px 0']]);
      rule('.js [data-animate="slide-right"]:not(.is-visible)', [['translate', '-40px 0']]);
      rule('.js [data-animate="zoom-in"]:not(.is-visible)', [['scale', '0.85']]);
      out.push('@media (prefers-reduced-motion: reduce) {');
      rule('.js [data-animate]:not(.is-visible)', [['opacity', '1'], ['translate', 'none'], ['scale', 'none']], null, '  ');
      out.pop();
      out.push('}', '');
    }

    banner('Mobile layout: elements stack in reading order');
    out.push('@media (max-width: ' + MOBILE_BREAKPOINT + 'px) {');
    const m = (sel, decls) => rule(sel, decls, null, '  ');
    m('.section', [['height', 'auto'], ['min-height', '0']]);
    m('.section-inner', [['display', 'flex'], ['flex-direction', 'column'], ['align-items', 'stretch'], ['gap', '16px'], ['width', '100%'], ['height', 'auto'], ['padding', '40px 20px']]);
    m('.section .el', [['position', 'relative'], ['left', 'auto'], ['top', 'auto'], ['width', '100%'], ['height', 'auto'], ['min-height', '0'], ['transform', 'none']]);
    m('.section .el.is-text', [['font-size', 'clamp(14px, calc(var(--fs) * 0.62 + 6px), var(--fs))']]);
    m('.section .el.is-button,\n  .section .el.is-shape,\n  .section .el.is-image,\n  .section .el.is-video', [['width', 'min(100%, var(--w))'], ['align-self', 'var(--m-align)']]);
    m('.section .el.is-button,\n  .section .el.is-shape', [['height', 'var(--h)']]);
    m('.section .el.is-image,\n  .section .el.is-video', [['height', 'auto'], ['aspect-ratio', 'var(--ratio)']]);
    m('.section .el.hide-mobile', [['display', 'none']]);
    out.pop();
    out.push('}', '');

    if (st.customCss && st.customCss.trim()) {
      banner('Custom CSS');
      out.push(st.customCss.trim().replace(/<\/style/gi, '<\\/style'), '');
    }
    return out.join('\n');
  }

  const ANIMATION_JS = [
    '// Reveal elements that have a data-animate attribute when they scroll into view.',
    '(function () {',
    "  'use strict';",
    "  var items = document.querySelectorAll('[data-animate]');",
    "  if (!('IntersectionObserver' in window)) {",
    "    items.forEach(function (el) { el.classList.add('is-visible'); });",
    '    return;',
    '  }',
    '  var observer = new IntersectionObserver(function (entries) {',
    '    entries.forEach(function (entry) {',
    '      if (entry.isIntersecting) {',
    "        entry.target.classList.add('is-visible');",
    '        observer.unobserve(entry.target);',
    '      }',
    '    });',
    '  }, { threshold: 0.15 });',
    '  items.forEach(function (el) { observer.observe(el); });',
    '})();',
    ''
  ].join('\n');

  function buildJs(project) {
    const st = project.settings;
    const out = ['/*', ' * ' + safeComment(st.title || project.name) + ' - script.js', ' * Generated by SiteCraft. Plain JavaScript, no dependencies.', ' */', ''];
    let empty = true;
    if (usesAnimations(project)) { out.push(ANIMATION_JS); empty = false; }
    if (st.customJs && st.customJs.trim()) {
      out.push('// ---------- Custom JavaScript ----------', st.customJs.trim(), '');
      empty = false;
    }
    if (empty) out.push('// Nothing interactive yet. Add your own code here.', '');
    return out.join('\n');
  }

  function buildPageHtml(project, page, names, src, inline) {
    const st = project.settings;
    const title = page.title || (page.slug === 'index' ? (st.title || project.name) : page.name + ' | ' + (st.title || project.name));
    const description = page.description || st.description;
    const fontsHref = googleFontsHref(usedFonts(project));
    const animations = usesAnimations(project);
    const L = [];
    L.push('<!DOCTYPE html>');
    L.push('<html lang="' + esc(st.lang || 'en') + '">');
    L.push('<head>');
    L.push('  <meta charset="utf-8">');
    L.push('  <meta name="viewport" content="width=device-width, initial-scale=1">');
    L.push('  <title>' + esc(title) + '</title>');
    if (description) L.push('  <meta name="description" content="' + esc(description) + '">');
    if (st.favicon) L.push('  <link rel="icon" href="' + esc(src(st.favicon)) + '">');
    if (fontsHref) {
      L.push('  <link rel="preconnect" href="https://fonts.googleapis.com">');
      L.push('  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>');
      L.push('  <link rel="stylesheet" href="' + esc(fontsHref) + '">');
    }
    if (inline) L.push('  <style>\n' + inline.css + '\n  </style>');
    else L.push('  <link rel="stylesheet" href="styles.css">');
    if (animations) L.push("  <script>document.documentElement.classList.add('js');</script>");
    L.push('</head>');
    L.push('<body class="page-' + esc(page.slug) + '">');
    page.sections.forEach((sec) => {
      L.push('');
      L.push('  <!-- ' + safeHtmlComment(sec.name) + ' -->');
      L.push('  <section id="' + esc(names.anchors[sec.id]) + '" class="section ' + names.classes[sec.id] + '">');
      L.push('    <div class="section-inner">');
      visibleElements(sec).forEach((el) => {
        L.push('      ' + renderElement(el, { className: names.classes[el.id], src }));
      });
      L.push('    </div>');
      L.push('  </section>');
    });
    L.push('');
    if (inline) L.push('  <script>\n' + inline.js.replace(/<\/script/gi, '<\\/script') + '\n  </script>');
    else L.push('  <script src="script.js" defer></script>');
    L.push('</body>');
    L.push('</html>');
    L.push('');
    return L.join('\n');
  }

  /**
   * Build every file of the site.
   * Returns { files: [{ path, content }], assets: [{ path, source }] }.
   * `assets` lists images that must be copied next to the HTML
   * (uploads on the server or data: URLs from the browser).
   * With opts.inline the CSS/JS are embedded (used for live preview) and
   * asset URLs are left untouched.
   */
  function buildSite(input, opts) {
    opts = opts || {};
    const project = normalizeProject(input);
    const assets = [];
    const bySource = {};
    const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/svg+xml': 'svg', 'image/x-icon': 'ico', 'image/avif': 'avif' };
    const src = (s) => {
      if (!s || opts.inline) return s || '';
      if (bySource[s]) return bySource[s];
      let path = null;
      const data = /^data:([\w/+.-]+);base64,/.exec(s);
      if (data) path = 'assets/image-' + (assets.length + 1) + '.' + (EXT[data[1]] || 'bin');
      else if (s.indexOf('/uploads/') === 0) path = 'assets/' + s.split('/').pop().replace(/[^\w.-]/g, '');
      if (!path) return s;
      bySource[s] = path;
      assets.push({ path, source: s });
      return path;
    };
    const names = assignNames(project);
    const css = buildCss(project, names, src);
    const js = buildJs(project);
    const files = project.pages.map((page) => ({
      path: page.slug + '.html',
      pageId: page.id,
      content: buildPageHtml(project, page, names, src, opts.inline ? { css, js } : null)
    }));
    if (!opts.inline) files.push({ path: 'styles.css', content: css }, { path: 'script.js', content: js });
    return { files, assets };
  }

  /** One self-contained HTML document for a page (live preview). */
  function buildPreview(project, pageId) {
    const site = buildSite(project, { inline: true });
    const file = site.files.find((f) => f.pageId === pageId) || site.files[0];
    return file.content;
  }

  return {
    FONT_NAMES, GOOGLE_FONTS, SYSTEM_FONTS, SHADOWS, CLIP_PATHS, SHAPES, ANIMATIONS, TEXT_TAGS, ELEMENT_TYPES,
    fontStack, googleFontsHref, slugify, esc, gradientCss, parseDeclarations, videoEmbedUrl,
    normalizeProject, normalizeElement, visualDecls, positionDecls, sectionDecls, declsToInline,
    renderElement, assignNames, usedFonts, buildSite, buildPreview
  };
});
