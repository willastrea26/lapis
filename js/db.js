/* Lapis: local storage on the device (IndexedDB).
   Table names match the Supabase schema so the data layer can be swapped later. */
(function (L) {
  'use strict';
  const DB_NAME = 'lapis-demo';
  const VERSION = 1;
  const TABLES = ['organisations', 'profiles', 'memberships', 'clients', 'report_templates', 'definitions',
    'classifications', 'comment_phrases', 'jobs', 'locations', 'floor_plans', 'photos', 'reports'];
  let opening = null;

  function open() {
    if (opening) return opening;
    opening = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        TABLES.forEach((t) => { if (!db.objectStoreNames.contains(t)) db.createObjectStore(t, { keyPath: 'id' }); });
        if (!db.objectStoreNames.contains('files')) db.createObjectStore('files');
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return opening;
  }

  function run(store, mode, make) {
    return open().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(store, mode);
      const req = make(tx.objectStore(store));
      tx.oncomplete = () => resolve(req ? req.result : undefined);
      tx.onerror = () => reject(tx.error || (req && req.error));
      tx.onabort = () => reject(tx.error);
    }));
  }

  const DB = {
    TABLES,
    getAll: (store) => run(store, 'readonly', (s) => s.getAll()),
    get: (store, key) => run(store, 'readonly', (s) => s.get(key)),
    put: (store, value, key) => run(store, 'readwrite', (s) => (key === undefined ? s.put(value) : s.put(value, key))),
    del: (store, key) => run(store, 'readwrite', (s) => s.delete(key)),
    delPrefix: (store, prefix) => run(store, 'readwrite', (s) => s.delete(IDBKeyRange.bound(prefix, prefix + '￿'))), // every key starting with prefix
    putMany: (store, values) => open().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      const s = tx.objectStore(store);
      values.forEach((v) => s.put(v));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    })),
    clearAll: () => open().then((db) => new Promise((resolve, reject) => {
      const names = Array.from(db.objectStoreNames);
      const tx = db.transaction(names, 'readwrite');
      names.forEach((n) => tx.objectStore(n).clear());
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    })),
  };

  L.DB = DB;
})(window.Lapis);
