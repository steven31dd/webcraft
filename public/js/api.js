/*
 * Data access. Talks to the Express API when the editor is served by the
 * Node server; falls back to the browser's localStorage when it isn't
 * (e.g. the standalone single-file build), so the editor always works.
 */
window.SC = window.SC || {};
(function (SC) {
  'use strict';
  const INDEX_KEY = 'sitecraft:index';
  const PROJECT_KEY = 'sitecraft:project:';

  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }
  };
  SC.ls = ls;

  async function request(url, options) {
    const res = await fetch(url, Object.assign({ headers: { 'Content-Type': 'application/json' } }, options));
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || res.statusText);
    return body;
  }

  const localIndex = () => { try { return JSON.parse(ls.get(INDEX_KEY) || '[]'); } catch (e) { return []; } };

  const api = SC.api = {
    mode: 'local',

    async init() {
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 2000);
        const res = await fetch('api/health', { signal: ctrl.signal });
        clearTimeout(timer);
        const body = await res.json();
        if (res.ok && body.ok && body.name === 'sitecraft') api.mode = 'server';
      } catch (e) { /* no server: stay local */ }
      return api.mode;
    },

    async list() {
      if (api.mode === 'server') return request('api/projects');
      return localIndex().sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    },

    async get(id) {
      if (api.mode === 'server') return request('api/projects/' + encodeURIComponent(id));
      const raw = ls.get(PROJECT_KEY + id);
      if (!raw) throw new Error('Project not found');
      return JSON.parse(raw);
    },

    async create(project) {
      if (api.mode === 'server') return request('api/projects', { method: 'POST', body: JSON.stringify(project) });
      project.createdAt = project.updatedAt = new Date().toISOString();
      await api.save(project);
      return project;
    },

    async save(project) {
      if (api.mode === 'server') {
        return request('api/projects/' + encodeURIComponent(project.id), { method: 'PUT', body: JSON.stringify(project) });
      }
      if (!ls.set(PROJECT_KEY + project.id, JSON.stringify(project))) {
        throw new Error('Browser storage is full. Use smaller images, or run the Node server for unlimited storage.');
      }
      const index = localIndex().filter((p) => p.id !== project.id);
      index.push({ id: project.id, name: project.name, updatedAt: project.updatedAt, pageCount: project.pages.length });
      ls.set(INDEX_KEY, JSON.stringify(index));
      return { ok: true };
    },

    async remove(id) {
      if (api.mode === 'server') return request('api/projects/' + encodeURIComponent(id), { method: 'DELETE' });
      ls.del(PROJECT_KEY + id);
      ls.set(INDEX_KEY, JSON.stringify(localIndex().filter((p) => p.id !== id)));
      return { ok: true };
    },

    /** Upload an image file; resolves to a URL usable in the project. */
    async upload(file) {
      if (!/^image\//.test(file.type)) throw new Error('Please choose an image file.');
      let dataUrl = await SC.readFileAsDataUrl(file);
      if (api.mode === 'server') {
        if (file.type === 'image/svg+xml') dataUrl = await shrink(dataUrl, 'image/png');
        const { url } = await request('api/uploads', { method: 'POST', body: JSON.stringify({ name: file.name, data: dataUrl }) });
        return url;
      }
      // Local mode keeps images inside the project, so keep them small.
      if (file.size > 250 * 1024 && file.type !== 'image/gif' && file.type !== 'image/svg+xml') dataUrl = await shrink(dataUrl, 'image/webp');
      return dataUrl;
    },

    /** Server only: write the site to exports/<name>/ on disk. */
    async publish(id) {
      return request('api/projects/' + encodeURIComponent(id) + '/export', { method: 'POST' });
    }
  };

  function shrink(dataUrl, type, maxSide) {
    maxSide = maxSide || 1600;
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || maxSide, img.naturalHeight || maxSide));
        const c = document.createElement('canvas');
        c.width = Math.round((img.naturalWidth || maxSide) * scale);
        c.height = Math.round((img.naturalHeight || maxSide) * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL(type, 0.85));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  }
})(window.SC);
