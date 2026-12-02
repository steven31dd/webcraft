/*
 * Starter content: element presets, ready-made section blocks and full-site
 * templates. Everything here is plain data, so adding a new block is just
 * adding a function that returns a section.
 */
window.SC = window.SC || {};
(function (SC) {
  'use strict';
  const C = { ink: '#0f172a', muted: '#475569', soft: '#94a3b8', accent: '#6366f1', pink: '#ec4899', light: '#f8fafc', line: '#e2e8f0', white: '#ffffff' };
  const photo = (seed, w, h) => `https://picsum.photos/seed/${seed}/${w}/${h}`;

  // ---- Element factories ----------------------------------------------------
  function base(type, name, x, y, w, h, style, extra) {
    return Object.assign({ id: SC.uid('el'), type, name, x, y, w, h, rotate: 0, z: 0, style: style || {} }, extra || {});
  }
  const text = (name, content, x, y, w, h, style, extra) => base('text', name, x, y, w, h,
    Object.assign({ fontFamily: 'Inter', fontSize: 18, fontWeight: 400, lineHeight: 1.5, color: C.ink, textAlign: 'left' }, style),
    Object.assign({ tag: 'p', content }, extra));
  const button = (name, label, x, y, w, h, style, extra) => base('button', name, x, y, w, h,
    Object.assign({ fontFamily: 'Inter', fontSize: 16, fontWeight: 600, color: C.white, backgroundColor: C.accent, borderRadius: 999, textAlign: 'center', lineHeight: 1.2, hoverScale: 1.04 }, style),
    Object.assign({ content: label, link: { href: '#', newTab: false } }, extra));
  const navLink = (label, href, x, y, w) => button('Nav ' + label, label, x, y, w, 40,
    { backgroundColor: '', color: C.muted, fontWeight: 500, hoverColor: C.accent, hoverScale: 1 }, { link: { href }, mobileHidden: true });
  const shape = (name, kind, x, y, w, h, style, extra) => base('shape', name, x, y, w, h, Object.assign({ backgroundColor: C.accent }, style), Object.assign({ shape: kind }, extra));
  const image = (name, src, x, y, w, h, style, extra) => base('image', name, x, y, w, h, style || {}, Object.assign({ src, alt: '', fit: 'cover' }, extra));

  function section(name, height, style, elements, extra) {
    elements.forEach((el, i) => { if (!el.z) el.z = i + 1; });
    return Object.assign({ id: SC.uid('sec'), name, height, style: style || {}, elements }, extra || {});
  }

  // ---- Presets for the "Add" tab -------------------------------------------
  SC.presets = {
    heading: () => text('Heading', 'Add a heading', 0, 0, 640, 70, { fontFamily: 'Poppins', fontSize: 52, fontWeight: 700, lineHeight: 1.15 }, { tag: 'h2' }),
    subheading: () => text('Subheading', 'Add a subheading', 0, 0, 520, 40, { fontFamily: 'Poppins', fontSize: 28, fontWeight: 600, lineHeight: 1.3 }, { tag: 'h3' }),
    body: () => text('Text', 'Add a little bit of body text. Double-click to edit, and use the panel on the right to style it.', 0, 0, 440, 60, { fontSize: 17, color: C.muted, lineHeight: 1.6 }),
    quote: () => text('Quote', '“Design is not just what it looks like. Design is how it works.”', 0, 0, 620, 80, { fontFamily: 'Playfair Display', fontSize: 30, italic: true, lineHeight: 1.35, textAlign: 'center' }),
    label: () => text('Label', 'NEW ARRIVAL', 0, 0, 200, 22, { fontSize: 13, fontWeight: 700, letterSpacing: 2, color: C.accent }),
    button: () => button('Button', 'Click me', 0, 0, 180, 52),
    buttonOutline: () => button('Outline button', 'Learn more', 0, 0, 180, 52, { backgroundColor: '', color: C.accent, borderWidth: 2, borderColor: C.accent, hoverBg: C.accent, hoverColor: C.white, hoverScale: 1 }),
    image: () => image('Image', photo('sitecraft-' + Math.floor(Math.random() * 1000), 900, 600), 0, 0, 420, 280, { borderRadius: 16 }),
    video: () => base('video', 'Video', 0, 0, 560, 315, { borderRadius: 12 }, { src: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' }),
    html: () => base('html', 'Custom HTML', 0, 0, 360, 120, { backgroundColor: '#f1f5f9', borderRadius: 12, padding: 16 },
      { content: '<strong>Custom HTML</strong><br>Paste any embed or markup here: forms, maps, widgets.' }),
    shape: (kind) => shape(kind === 'line' ? 'Line' : kind[0].toUpperCase() + kind.slice(1), kind === 'line' ? 'rect' : kind, 0, 0,
      kind === 'line' ? 300 : 200, kind === 'line' ? 4 : 200,
      { backgroundColor: kind === 'line' ? C.ink : C.accent, borderRadius: kind === 'rounded' ? 28 : (kind === 'line' ? 2 : 0) })
  };
  // "rounded" is just a rect with a radius
  const presetShape = SC.presets.shape;
  SC.presets.shape = (kind) => { const el = presetShape(kind); if (kind === 'rounded') el.shape = 'rect'; return el; };

  // ---- Section blocks -------------------------------------------------------
  const blocks = {
    navbar(o) {
      o = o || {};
      const links = o.links || [['Features', '#features'], ['Work', '#work'], ['About', 'about.html']];
      const els = [text('Logo', o.logo || '◆ Brightside', 40, 24, 260, 33, { fontFamily: 'Poppins', fontSize: 22, fontWeight: 700 })];
      let x = 1000 - links.length * 100;
      links.forEach(([label, href]) => { els.push(navLink(label, href, x, 22, 96)); x += 100; });
      els.push(button('Nav button', o.cta || 'Get started', 1010, 18, 150, 48, { fontSize: 15 }));
      return section('Navigation', 84, { backgroundColor: o.bg || 'rgba(255, 255, 255, 0.92)' }, els, { sticky: true });
    },

    hero() {
      return section('Hero', 660, { gradient: { from: '#eef2ff', to: '#fdf2f8', angle: 135 } }, [
        shape('Blob left', 'ellipse', -140, -160, 440, 440, { backgroundColor: C.accent, opacity: 0.12 }, { mobileHidden: true }),
        shape('Blob right', 'ellipse', 1010, 450, 320, 320, { backgroundColor: C.pink, opacity: 0.12 }, { mobileHidden: true }),
        text('Hero badge', '✨ New: launch in minutes', 60, 138, 250, 37, { fontSize: 14, fontWeight: 600, color: C.accent, backgroundColor: C.white, borderRadius: 999, padding: 8, textAlign: 'center', lineHeight: 1.5, boxShadow: '0 4px 14px rgba(15, 23, 42, 0.08)' }),
        text('Hero title', 'Build beautiful websites without writing code', 60, 196, 560, 190,
          { fontFamily: 'Poppins', fontSize: 56, fontWeight: 700, lineHeight: 1.12 }, { tag: 'h1', animation: 'slide-up' }),
        text('Hero subtitle', 'Drag, drop and customise every detail. When you are done, export clean HTML, CSS and JavaScript that you can host anywhere.',
          60, 404, 500, 93, { fontSize: 19, color: C.muted, lineHeight: 1.6 }, { animation: 'slide-up', animDelay: 0.1 }),
        button('Hero primary button', 'Start for free', 60, 530, 180, 56, { boxShadow: '0 12px 32px rgba(99, 102, 241, 0.35)' }, { animation: 'slide-up', animDelay: 0.2 }),
        button('Hero secondary button', 'See how it works', 256, 530, 200, 56, { backgroundColor: C.white, color: C.ink, borderWidth: 1, borderColor: C.line }, { animation: 'slide-up', animDelay: 0.25, link: { href: '#features' } }),
        image('Hero image', photo('sitecraft-hero', 960, 840), 670, 110, 470, 440, { borderRadius: 28, boxShadow: '0 24px 60px rgba(15, 23, 42, 0.28)' }, { animation: 'zoom-in', alt: 'Product screenshot' })
      ]);
    },

    features() {
      const cards = [
        ['⚡', 'Lightning fast', 'Static HTML and CSS load instantly on any host, with no frameworks to slow things down.'],
        ['🎨', 'Fully customisable', 'Fonts, colours, gradients, shadows, animations. Change anything with a click.'],
        ['📱', 'Mobile ready', 'Layouts automatically stack into a clean single column on phones.']
      ];
      const els = [
        text('Features label', 'FEATURES', 0, 90, 1200, 21, { fontSize: 14, fontWeight: 700, letterSpacing: 2, color: C.accent, textAlign: 'center' }),
        text('Features title', 'Everything you need to launch', 200, 120, 800, 53, { fontFamily: 'Poppins', fontSize: 40, fontWeight: 700, textAlign: 'center', lineHeight: 1.3 }, { tag: 'h2' }),
        text('Features intro', 'A complete toolkit for building pages people love to visit.', 250, 184, 700, 29, { fontSize: 18, color: C.muted, textAlign: 'center' })
      ];
      cards.forEach(([icon, title, body], i) => {
        const x = 60 + i * 380;
        const anim = { animation: 'slide-up', animDelay: i * 0.1 };
        els.push(shape(`Card ${i + 1}`, 'rect', x, 260, 320, 270, { backgroundColor: C.light, borderRadius: 20, borderWidth: 1, borderColor: C.line, hoverShadow: '0 12px 32px rgba(15, 23, 42, 0.14)', hoverScale: 1.02 }, Object.assign({ mobileHidden: true }, anim)));
        els.push(text(`Card ${i + 1} icon`, icon, x + 32, 292, 60, 48, { fontSize: 34, lineHeight: 1.4 }, anim));
        els.push(text(`Card ${i + 1} title`, title, x + 32, 356, 256, 33, { fontFamily: 'Poppins', fontSize: 22, fontWeight: 600 }, Object.assign({ tag: 'h3' }, anim)));
        els.push(text(`Card ${i + 1} text`, body, x + 32, 400, 256, 78, { fontSize: 16, color: C.muted, lineHeight: 1.6 }, anim));
      });
      return section('Features', 620, { backgroundColor: C.white }, els);
    },

    gallery() {
      const els = [
        text('Work title', 'Recent work', 60, 90, 600, 53, { fontFamily: 'Poppins', fontSize: 40, fontWeight: 700, color: C.white, lineHeight: 1.3 }, { tag: 'h2' }),
        text('Work intro', 'A few projects built with SiteCraft.', 60, 150, 600, 29, { fontSize: 18, color: C.soft })
      ];
      ['studio', 'mountain', 'city'].forEach((seed, i) => {
        els.push(image(`Work image ${i + 1}`, photo('sitecraft-' + seed, 640, 720), 60 + i * 380, 220, 320, 360,
          { borderRadius: 18, hoverScale: 1.03, hoverShadow: '0 24px 60px rgba(0, 0, 0, 0.5)' }, { animation: 'fade-in', animDelay: i * 0.12, alt: 'Project ' + (i + 1) }));
      });
      return section('Work', 680, { backgroundColor: C.ink }, els);
    },

    testimonial() {
      return section('Testimonial', 440, { backgroundColor: C.light }, [
        text('Quote mark', '“', 560, 40, 80, 100, { fontFamily: 'Playfair Display', fontSize: 120, color: C.accent, textAlign: 'center', lineHeight: 1 }),
        text('Quote', 'We rebuilt our whole marketing site in an afternoon. The exported code is so clean our developers actually enjoy working with it.',
          150, 150, 900, 105, { fontFamily: 'Playfair Display', fontSize: 28, italic: true, textAlign: 'center', lineHeight: 1.5 }, { animation: 'fade-in' }),
        text('Quote author', 'Maya Chen', 450, 290, 300, 24, { fontSize: 16, fontWeight: 700, textAlign: 'center' }),
        text('Quote role', 'Head of Marketing, Northwind', 400, 316, 400, 21, { fontSize: 14, color: C.muted, textAlign: 'center' })
      ]);
    },

    cta(o) {
      o = o || {};
      return section('Call to action', 380, { gradient: { from: C.accent, to: C.pink, angle: 120 } }, [
        text('CTA title', o.title || 'Ready to build something great?', 150, 96, 900, 53, { fontFamily: 'Poppins', fontSize: 40, fontWeight: 700, color: C.white, textAlign: 'center', lineHeight: 1.3 }, { tag: 'h2', animation: 'zoom-in' }),
        text('CTA text', o.text || 'Join thousands of creators shipping websites they are proud of.', 250, 162, 700, 29, { fontSize: 18, color: 'rgba(255, 255, 255, 0.88)', textAlign: 'center' }),
        button('CTA button', o.button || 'Get started free', 500, 232, 200, 56, { backgroundColor: C.white, color: C.accent, hoverScale: 1.06 })
      ]);
    },

    footer(o) {
      o = o || {};
      return section('Footer', 200, { backgroundColor: C.ink }, [
        text('Footer logo', o.logo || '◆ Brightside', 60, 60, 300, 33, { fontFamily: 'Poppins', fontSize: 22, fontWeight: 700, color: C.white }),
        text('Footer note', '© 2026 ' + (o.owner || 'Brightside') + '. Made with SiteCraft.', 60, 104, 420, 22, { fontSize: 14, color: C.soft }),
        button('Footer link 1', 'Twitter', 820, 64, 100, 40, { backgroundColor: '', color: '#cbd5e1', fontWeight: 500, hoverColor: C.white, hoverScale: 1 }, { link: { href: 'https://twitter.com', newTab: true } }),
        button('Footer link 2', 'GitHub', 930, 64, 100, 40, { backgroundColor: '', color: '#cbd5e1', fontWeight: 500, hoverColor: C.white, hoverScale: 1 }, { link: { href: 'https://github.com', newTab: true } }),
        button('Footer link 3', 'Contact', 1040, 64, 100, 40, { backgroundColor: '', color: '#cbd5e1', fontWeight: 500, hoverColor: C.white, hoverScale: 1 }, { link: { href: 'mailto:hello@example.com' } })
      ]);
    },

    about() {
      return section('About', 560, { backgroundColor: C.white }, [
        text('About label', 'ABOUT US', 60, 100, 300, 21, { fontSize: 14, fontWeight: 700, letterSpacing: 2, color: C.accent }),
        text('About title', 'We help small teams look big online', 60, 132, 520, 106, { fontFamily: 'Poppins', fontSize: 40, fontWeight: 700, lineHeight: 1.3 }, { tag: 'h1' }),
        text('About text', 'Brightside started in 2024 with a simple idea: anyone should be able to publish a beautiful, fast website and own the code behind it. Today we power thousands of sites around the world.',
          60, 262, 500, 140, { fontSize: 18, color: C.muted, lineHeight: 1.7 }),
        image('About image', photo('sitecraft-team', 1000, 800), 640, 80, 500, 400, { borderRadius: 24 }, { alt: 'Our team' })
      ]);
    },

    portfolioHero() {
      return section('Intro', 640, { backgroundColor: '#111827' }, [
        text('Intro label', 'DESIGNER & DEVELOPER', 60, 170, 400, 21, { fontSize: 14, fontWeight: 700, letterSpacing: 3, color: '#f59e0b' }),
        text('Intro title', 'I craft digital experiences people remember.', 60, 206, 620, 200,
          { fontFamily: 'DM Serif Display', fontSize: 68, color: C.white, lineHeight: 1.1 }, { tag: 'h1', animation: 'slide-up' }),
        text('Intro text', 'Hi, I am Alex. I help brands tell their story through thoughtful design and fast, accessible websites.',
          60, 428, 520, 64, { fontSize: 19, color: '#cbd5e1', lineHeight: 1.6 }, { animation: 'slide-up', animDelay: 0.1 }),
        button('Intro button', 'View my work', 60, 520, 190, 56, { backgroundColor: '#f59e0b', color: '#111827' }, { link: { href: '#work' } }),
        shape('Intro ring', 'ellipse', 760, 110, 420, 420, { backgroundColor: '', borderWidth: 2, borderColor: '#f59e0b', opacity: 0.6 }, { mobileHidden: true }),
        image('Intro portrait', photo('sitecraft-portrait', 700, 700), 790, 140, 360, 360, { borderRadius: 999 }, { animation: 'zoom-in', alt: 'Portrait of Alex' })
      ]);
    },

    blank() {
      return section('Blank section', 480, { backgroundColor: C.white }, []);
    }
  };

  SC.blocks = [
    { id: 'navbar', name: 'Navigation bar', make: () => blocks.navbar() },
    { id: 'hero', name: 'Hero', make: blocks.hero },
    { id: 'features', name: 'Features', make: blocks.features },
    { id: 'gallery', name: 'Gallery', make: blocks.gallery },
    { id: 'about', name: 'About', make: blocks.about },
    { id: 'testimonial', name: 'Testimonial', make: blocks.testimonial },
    { id: 'cta', name: 'Call to action', make: () => blocks.cta() },
    { id: 'footer', name: 'Footer', make: () => blocks.footer() },
    { id: 'portfolio-hero', name: 'Portfolio intro', make: blocks.portfolioHero },
    { id: 'blank', name: 'Blank', make: blocks.blank }
  ];
  SC.blankSection = blocks.blank;

  // ---- Whole-site templates -------------------------------------------------
  function project(name, pages, settings) {
    return {
      id: SC.uid('site'),
      name,
      settings: Object.assign({
        title: name, description: '', lang: 'en', canvasWidth: 1200, defaultFont: 'Inter',
        textColor: C.ink, pageBackground: C.white,
        palette: [C.ink, C.accent, C.pink, C.light, C.white], favicon: '', customCss: '', customJs: ''
      }, settings || {}),
      pages: pages.map(([pageName, sections], i) => ({ id: SC.uid('page'), name: pageName, slug: i === 0 ? 'index' : '', title: '', description: '', sections }))
    };
  }

  SC.templates = [
    {
      id: 'landing',
      name: 'Startup landing page',
      description: 'Hero, features, gallery, testimonial and a second "About" page.',
      make: () => project('Brightside', [
        ['Home', [blocks.navbar(), blocks.hero(), blocks.features(), blocks.gallery(), blocks.testimonial(), blocks.cta(), blocks.footer()]],
        ['About', [blocks.navbar({ links: [['Home', 'index.html'], ['Features', 'index.html#features'], ['About', 'about.html']] }), blocks.about(), blocks.cta({ title: 'Want to work with us?', button: 'Say hello' }), blocks.footer()]]
      ], { description: 'Build beautiful websites without writing code.' })
    },
    {
      id: 'portfolio',
      name: 'Personal portfolio',
      description: 'Dark, elegant one-pager for designers and developers.',
      make: () => {
        const p = project('Alex Rivera', [[
          'Home', [
            blocks.navbar({ logo: 'Alex Rivera', cta: 'Hire me', bg: '#111827', links: [['Work', '#work'], ['About', '#testimonial']] }),
            blocks.portfolioHero(), blocks.gallery(), blocks.testimonial(),
            blocks.cta({ title: 'Let’s work together', text: 'Have a project in mind? I would love to hear about it.', button: 'Email me' }),
            blocks.footer({ logo: 'Alex Rivera', owner: 'Alex Rivera' })
          ]
        ]], { defaultFont: 'DM Sans', palette: ['#111827', '#f59e0b', '#f8fafc', '#cbd5e1', '#ffffff'] });
        // Light text for the dark navigation bar
        p.pages[0].sections[0].elements.forEach((e) => {
          if (e.type === 'text') e.style.color = C.white;
          if (e.name.indexOf('Nav ') === 0) { e.style.color = '#cbd5e1'; e.style.hoverColor = '#f59e0b'; }
          if (e.name === 'Nav button') { e.style.backgroundColor = '#f59e0b'; e.style.color = '#111827'; e.link.href = 'mailto:alex@example.com'; }
        });
        return p;
      }
    },
    {
      id: 'blank',
      name: 'Blank canvas',
      description: 'Start from an empty page.',
      make: () => project('My website', [['Home', [blocks.blank()]]])
    }
  ];
})(window.SC);
