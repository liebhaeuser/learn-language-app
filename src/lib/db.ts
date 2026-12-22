/* Kleine IndexedDB-Hülle: ein Schlüssel-Wert-Speicher für die App-Daten und einer für Tonaufnahmen. */
const DB = 'vokabeltraining';
let dbp: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');
      if (!d.objectStoreNames.contains('audio')) d.createObjectStore('audio');
    };
    r.onsuccess = () => {
      const d = r.result;
      // another tab wants to upgrade: let go, the next call opens again
      d.onversionchange = () => { d.close(); dbp = null; };
      d.onclose = () => { dbp = null; };
      res(d);
    };
    r.onerror = () => { dbp = null; rej(r.error); };   // a failed open must not stay cached: the next call tries again
  });
  return dbp;
}
async function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await open();
  return new Promise((res, rej) => {
    const t = d.transaction(store, mode);
    const q = fn(t.objectStore(store));
    // only a completed transaction is stored: a full disk can still abort it after the request succeeded
    t.oncomplete = () => res(q.result);
    t.onabort = t.onerror = () => rej(t.error || q.error);
  });
}
/** Read that reports errors (rejects) – used for the app data, so a failed read is never mistaken for "empty". */
export const kvLoad = <T>(k: string) => tx<T | undefined>('kv', 'readonly', s => s.get(k) as IDBRequest<T | undefined>);
/** Write that reports whether it worked. */
export const kvSet = (k: string, v: unknown): Promise<boolean> => tx('kv', 'readwrite', s => s.put(v, k)).then(() => true, () => false);
export const audioGet = (k: string) => tx<Blob | undefined>('audio', 'readonly', s => s.get(k) as IDBRequest<Blob | undefined>).catch(() => undefined);
export const audioPut = (k: string, b: Blob) => tx('audio', 'readwrite', s => s.put(b, k)).catch(() => undefined);
export const audioClear = () => tx('audio', 'readwrite', s => s.clear()).catch(() => undefined);
