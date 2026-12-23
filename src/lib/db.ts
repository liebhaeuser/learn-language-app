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
/** The voice cache shares the storage quota with the progress data, so it is capped. */
export const AUDIO_MAX = 600;
export const audioCount = () => tx('audio', 'readonly', s => s.count()).catch(() => 0);
export async function audioPut(k: string, b: Blob) {
  try {
    await tx('audio', 'readwrite', s => s.put(b, k));
    const n = await tx('audio', 'readonly', s => s.count());
    if (n > AUDIO_MAX) await audioTrim(n - Math.floor(AUDIO_MAX * 0.8));
  } catch { /* cache only */ }
}
// shortcut: deletes the first keys in key order, not the oldest; a deleted recording is simply generated again
function audioTrim(drop: number): Promise<void> {
  return open().then(d => new Promise<void>((res, rej) => {
    const t = d.transaction('audio', 'readwrite'), c = t.objectStore('audio').openCursor();
    let left = drop;
    c.onsuccess = () => { const cur = c.result; if (cur && left-- > 0) { cur.delete(); cur.continue(); } };
    t.oncomplete = () => res(); t.onabort = () => rej(t.error);
  }));
}
export const audioClear = () => tx('audio', 'readwrite', s => s.clear()).catch(() => undefined);
