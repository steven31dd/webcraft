/*
 * In-memory storage. Handy for tests and demos (data is lost on restart).
 * Also a minimal example of what a new adapter needs to implement.
 */
class MemoryStore {
  constructor() {
    this.kind = 'memory';
    this.projects = new Map();
  }

  async init() {}

  async list() {
    return [...this.projects.values()]
      .map((p) => ({ id: p.id, name: p.name, updatedAt: p.updatedAt, pageCount: p.pages.length }))
      .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  }

  async get(id) {
    const p = this.projects.get(id);
    return p ? structuredClone(p) : null;
  }

  async save(project) {
    this.projects.set(project.id, structuredClone(project));
    return project;
  }

  async remove(id) {
    return this.projects.delete(id);
  }
}

module.exports = MemoryStore;
