// Stockage local (IndexedDB). Toutes les données restent sur l'appareil.

const DB_NAME = 'popote';
const DB_VERSION = 1;
export const STORES = ['recipes', 'images', 'shopping', 'plan', 'kv'];

let dbPromise;
function open() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const r = indexedDB.open(DB_NAME, DB_VERSION);
      r.onupgradeneeded = () => {
        const db = r.result;
        for (const name of ['recipes', 'images', 'shopping', 'plan']) {
          if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  }
  return dbPromise;
}

function request(r) {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

function done(t) {
  return new Promise((resolve, reject) => {
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('Transaction annulée'));
  });
}

export const db = {
  async all(store) {
    const d = await open();
    return request(d.transaction(store).objectStore(store).getAll());
  },
  async get(store, key) {
    const d = await open();
    return request(d.transaction(store).objectStore(store).get(key));
  },
  async put(store, value, key) {
    const d = await open();
    const t = d.transaction(store, 'readwrite');
    if (key === undefined) t.objectStore(store).put(value);
    else t.objectStore(store).put(value, key);
    return done(t);
  },
  async putMany(store, values) {
    const d = await open();
    const t = d.transaction(store, 'readwrite');
    const s = t.objectStore(store);
    for (const v of values) s.put(v);
    return done(t);
  },
  async del(store, key) {
    const d = await open();
    const t = d.transaction(store, 'readwrite');
    t.objectStore(store).delete(key);
    return done(t);
  },
  async delMany(store, keys) {
    const d = await open();
    const t = d.transaction(store, 'readwrite');
    const s = t.objectStore(store);
    for (const k of keys) s.delete(k);
    return done(t);
  },
  async clear(store) {
    const d = await open();
    const t = d.transaction(store, 'readwrite');
    t.objectStore(store).clear();
    return done(t);
  },
};
