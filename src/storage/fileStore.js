/*
 * File storage: one pretty-printed JSON file per project, plus a small index
 * file so listing projects never has to open every project.
 */
const fs = require('fs/promises');
const path = require('path');
const { httpError, isValidId } = require('../utils/http');

class FileStore {
  constructor(dir) {
    this.kind = 'file';
    this.dir = dir;
    this.indexFile = path.join(dir, '_index.json');
    this.queue = Promise.resolve(); // serialises index writes
  }

  async init() {
    await fs.mkdir(this.dir, { recursive: true });
  }

  fileFor(id) {
    if (!isValidId(id)) throw httpError(400, 'Invalid project id.');
    return path.join(this.dir, `${id}.json`);
  }

  async readIndex() {
    try {
      return JSON.parse(await fs.readFile(this.indexFile, 'utf8'));
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
      return this.rebuildIndex();
    }
  }

  async rebuildIndex() {
    const index = {};
    for (const file of await fs.readdir(this.dir)) {
      if (!file.endsWith('.json') || file.startsWith('_')) continue;
      try {
        const p = JSON.parse(await fs.readFile(path.join(this.dir, file), 'utf8'));
        index[p.id] = summary(p);
      } catch { /* skip unreadable files */ }
    }
    await writeAtomic(this.indexFile, JSON.stringify(index, null, 2));
    return index;
  }

  updateIndex(mutator) {
    this.queue = this.queue.then(async () => {
      const index = await this.readIndex();
      mutator(index);
      await writeAtomic(this.indexFile, JSON.stringify(index, null, 2));
    });
    return this.queue;
  }

  async list() {
    const index = await this.readIndex();
    return Object.values(index).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  }

  async get(id) {
    try {
      return JSON.parse(await fs.readFile(this.fileFor(id), 'utf8'));
    } catch (err) {
      if (err.code === 'ENOENT') return null;
      throw err;
    }
  }

  async save(project) {
    await writeAtomic(this.fileFor(project.id), JSON.stringify(project, null, 2));
    await this.updateIndex((index) => { index[project.id] = summary(project); });
    return project;
  }

  async remove(id) {
    try {
      await fs.unlink(this.fileFor(id));
    } catch (err) {
      if (err.code === 'ENOENT') return false;
      throw err;
    }
    await this.updateIndex((index) => { delete index[id]; });
    return true;
  }
}

function summary(p) {
  return { id: p.id, name: p.name, updatedAt: p.updatedAt, pageCount: (p.pages || []).length };
}

async function writeAtomic(file, content) {
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, content);
  await fs.rename(tmp, file);
}

module.exports = FileStore;
