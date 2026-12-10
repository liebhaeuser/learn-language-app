/* Backup file: all app data (books, words, progress, settings) as one JSON file; recordings are not included. */
import { repair, replaceAll, store, today, validData } from '../state';

const APP = 'vokabeltraining';

/** Download the backup file and remember the day. */
export function saveBackup(): string {
  const name = 'Vokabeltraining-Sicherung-' + today() + '.json';
  const blob = new Blob([JSON.stringify({ app: APP, exported: new Date().toISOString(), data: store.get() })], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  store.update(d => { d.backup = today(); });
  return name;
}
/** Read a backup file; throws a German message if it is not usable. Nothing is changed. */
export async function readBackup(file: File) {
  if (file.size > 30 * 1024 * 1024) throw new Error('Die Datei ist zu groß für eine Sicherung.');
  let j: unknown;
  try { j = JSON.parse(await file.text()); } catch { throw new Error('Die Datei ist keine Sicherung (kein gültiges JSON).'); }
  const o = j as { app?: string; data?: unknown };
  const fixed = o && o.app === APP ? repair(o.data) : null;
  if (!fixed || !validData(fixed)) throw new Error('Das ist keine Sicherung dieser App.');
  return fixed;
}
export { replaceAll };
