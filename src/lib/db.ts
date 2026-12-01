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
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
async function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await open();
  return new Promise((res, rej) => {
    const t = d.transaction(store, mode);
    const q = fn(t.objectStore(store));
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
  });
}
export const kvGet = <T>(k: string) => tx<T | undefined>('kv', 'readonly', s => s.get(k) as IDBRequest<T | undefined>).catch(() => undefined);
export const kvSet = (k: string, v: unknown) => tx('kv', 'readwrite', s => s.put(v, k)).catch(() => undefined);
export const audioGet = (k: string) => tx<Blob | undefined>('audio', 'readonly', s => s.get(k) as IDBRequest<Blob | undefined>).catch(() => undefined);
export const audioPut = (k: string, b: Blob) => tx('audio', 'readwrite', s => s.put(b, k)).catch(() => undefined);
export const audioClear = () => tx('audio', 'readwrite', s => s.clear()).catch(() => undefined);
