/*
 * Storage adapters
 * ----------------
 * Every adapter implements the same small interface:
 *
 *   kind                      a short name, e.g. "file"
 *   init()                    prepare the store (create folders, connect, ...)
 *   list()                    -> [{ id, name, updatedAt, pageCount }]
 *   get(id)                   -> project or null
 *   save(project)             -> project
 *   remove(id)                -> true if something was deleted
 *
 * To move to a database, write e.g. src/storage/postgresStore.js with the same
 * methods, register it below and start the server with SITECRAFT_STORAGE=postgres.
 */
const FileStore = require('./fileStore');
const MemoryStore = require('./memoryStore');

const adapters = {
  file: (config) => new FileStore(config.projectsDir),
  memory: () => new MemoryStore()
};

module.exports = function createStore(config) {
  const make = adapters[config.storage];
  if (!make) throw new Error(`Unknown storage adapter "${config.storage}". Available: ${Object.keys(adapters).join(', ')}`);
  return make(config);
};
