// MJ Cashflow — camada de dados (IndexedDB)
const DB_NAME = 'mj-cashflow';
const DB_VERSION = 2;
const STORES = ['accounts', 'categories', 'transactions', 'cards', 'budgets', 'goals', 'recurrences', 'investments', 'settings'];

const DB = {
  _db: null,

  open() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        for (const name of STORES) {
          if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => { DB._db = req.result; resolve(req.result); };
      req.onerror = () => reject(req.error);
    });
  },

  _tx(stores, mode = 'readonly') {
    return DB._db.transaction(stores, mode);
  },

  getAll(store) {
    return new Promise((resolve, reject) => {
      const req = DB._tx([store]).objectStore(store).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  },

  put(store, item) {
    return DB.putMany(store, [item]);
  },

  putMany(store, items) {
    return new Promise((resolve, reject) => {
      const tx = DB._tx([store], 'readwrite');
      const os = tx.objectStore(store);
      for (const it of items) os.put(it);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },

  delete(store, id) {
    return DB.deleteMany(store, [id]);
  },

  deleteMany(store, ids) {
    return new Promise((resolve, reject) => {
      const tx = DB._tx([store], 'readwrite');
      const os = tx.objectStore(store);
      for (const id of ids) os.delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },

  // Substitui todo o conteúdo do banco (usado na restauração do backup)
  replaceAll(data) {
    return new Promise((resolve, reject) => {
      const tx = DB._tx(STORES, 'readwrite');
      for (const name of STORES) {
        const os = tx.objectStore(name);
        os.clear();
        for (const it of (data[name] || [])) os.put(it);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },

  async loadAll() {
    const out = {};
    for (const name of STORES) out[name] = await DB.getAll(name);
    return out;
  },
};
