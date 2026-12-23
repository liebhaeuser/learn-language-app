import { useEffect, useSyncExternalStore } from 'react';
import { book, items, LANGN, store, today } from '../state';
import { ask, nav, setGuard, toast } from '../ui';
import { isSent, norm, uid } from '../lib/text';
import { parseOCR } from '../lib/scanParse';
import { prepImage, recognize } from '../lib/ocr';
import { warmAudio } from '../lib/speech';

interface Row { on: boolean; term: string; tr: string; ex: string; touched?: boolean; /** same word and translation already in the book: skipped */ dup?: boolean; /** same word with another translation: added only if ticked */ other?: boolean }
interface ScanState { chap: string; state: 'ocr' | 'review' | 'error'; prog: number; msg: string; img: string | null; rows: Row[]; file?: File }
let SCAN: ScanState | null = null;
let sv = 0; const subs = new Set<() => void>();
const bump = () => { sv++; subs.forEach(f => f()); };
const useScan = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => sv);
const pair = (term: string, tr: string) => norm(term) + '\n' + norm(tr);
/** How a row relates to the book. */
const marks = (term: string, tr: string) => {
  const same = items(book()).filter(i => !!term && norm(i.term) === norm(term));
  const dup = same.some(i => pair(i.term, i.tr) === pair(term, tr));
  return { dup, other: !dup && same.length > 0 };
};
/** Rows for the review list. Entries already in the book start unticked and are marked. */
const toRows = (r: { term: string; tr: string; ex?: string }[]): Row[] => r.map(x => {
  const m = marks(x.term, x.tr);
  return { on: !!(x.term && x.tr) && !m.dup && !m.other, term: x.term || '', tr: x.tr || '', ex: x.ex || '', ...m };
});
/** Set by "Stattdessen Text einfügen"; the vocab page opens the paste form. */
export let openPaste = false;
export const takeOpenPaste = () => { const v = openPaste; openPaste = false; return v; };

export function scanFromRows(rows: { term: string; tr: string; ex?: string }[], chap: string) {
  SCAN = { chap, state: 'review', prog: 1, msg: '', img: null, rows: toRows(rows) };
  bump(); nav('scan');
}
export async function scanFromFile(file: File, chap: string) {
  const b = book();
  const me: ScanState = { chap, state: 'ocr', prog: 0, msg: 'Bild wird vorbereitet …', img: URL.createObjectURL(file), rows: [], file };
  SCAN = me; bump(); nav('scan');
  try {
    const cv = await prepImage(file);
    if (SCAN !== me) return;
    me.msg = 'Texterkennung wird geladen …'; bump();
    const lines = await recognize(cv, b.lang, (f, msg) => { if (SCAN === me) { me.prog = f; me.msg = msg; bump(); } });
    if (SCAN !== me) return;
    me.rows = toRows(parseOCR(lines)); me.state = 'review'; bump();
  } catch (e) {
    if (SCAN !== me) return;
    console.warn('[scan]', e);
    me.state = 'error'; bump();
  }
}
function cancel() { if (SCAN?.img) URL.revokeObjectURL(SCAN.img); SCAN = null; bump(); nav('words'); }
function apply() {
  if (!SCAN) return;
  const b = book(), c = b.chapters.find(x => x.id === SCAN!.chap) || b.chapters[0];
  const have = new Set(items(b).map(i => pair(i.term, i.tr)));
  let n = 0, dup = 0; const added: string[] = [];
  store.update(() => {
    for (const r of SCAN!.rows) {
      const term = r.term.trim(), tr = r.tr.trim();
      // rows already in the book come unchecked; count them for the message before skipping unchecked rows
      if (term && have.has(pair(term, tr))) { if (r.on || r.dup) dup++; continue; }
      if (!r.on || !tr) continue;
      const ex = r.ex.trim();
      c.items.push({ id: uid(), kind: isSent(term) ? 'sentence' : 'word', term, tr, level: 0, added: today(), ...(ex ? { ex } : {}) });
      have.add(pair(term, tr)); added.push(term); n++;
    }
  });
  void warmAudio(added, b.lang);
  if (SCAN.img) URL.revokeObjectURL(SCAN.img);
  SCAN = null; bump(); nav('words');
  toast(n + (n === 1 ? ' Vokabel' : ' Vokabeln') + ' übernommen' + (dup ? ' · ' + dup + ' schon vorhanden' : ''), 3500);
}

export function Scan() {
  useScan();
  useEffect(() => { if (!SCAN) nav('words', false); }, []);
  // leaving by a tab or the back button would lose the checked rows: ask first
  useEffect(() => {
    setGuard(to => {
      if (SCAN?.state !== 'review' || !SCAN.rows.some(r => r.term || r.tr)) return false;
      ask('Scan verwerfen? Die geprüften Zeilen werden nicht gespeichert.', 'Verwerfen', () => { cancel(); if (to) nav(to); }, 'Weiter prüfen');
      return true;
    });
    return () => setGuard(null);
  }, []);
  if (!SCAN) return null;
  const s = SCAN, b = book(), c = b.chapters.find(x => x.id === s.chap) || b.chapters[0];
  const top = <div className="runtop"><button className="btn ghost" onClick={cancel}>Abbrechen</button><h2 style={{ margin: 0 }}>{s.img ? 'Seite scannen' : 'Vokabeln prüfen'}</h2></div>;
  if (s.state === 'ocr') return <>{top}<section className="card">
    {s.img && <img className="scanimg" src={s.img} alt="Foto der Vokabelseite" />}
    <p aria-live="polite">{s.msg}</p><div className="bar"><i style={{ width: Math.round(s.prog * 100) + '%' }} /></div>
  </section></>;
  if (s.state === 'error') return <>{top}<section className="card"><h3>Das hat nicht geklappt</h3>
    <p>Die Texterkennung braucht beim ersten Mal Internet, um ihre Sprachdaten zu laden. Prüfe die Verbindung und versuche es nochmal – oder tippe bzw. füge die Vokabeln als Text ein.</p>
    <div className="acts">
      {s.file && <button className="btn" onClick={() => { const f = s.file!, ch = s.chap; if (s.img) URL.revokeObjectURL(s.img); void scanFromFile(f, ch); }}>Nochmal versuchen</button>}
      <button className="btn ghost" onClick={() => { openPaste = true; cancel(); }}>Stattdessen Text einfügen</button>
    </div></section></>;
  const n = s.rows.filter(r => r.on && r.term && r.tr && !r.dup).length;
  const set = (i: number, k: 'term' | 'tr' | 'ex', v: string) => {
    const r = s.rows[i]; r[k] = v;
    if (k !== 'ex') Object.assign(r, marks(r.term.trim(), r.tr.trim()));
    if (k !== 'ex' && r.term.trim() && r.tr.trim() && !r.touched && !r.other) { r.on = true; r.touched = true; }
    bump();
  };
  return <>{top}
    <section className="card"><h3>{s.rows.length === 1 ? '1 Zeile erkannt' : s.rows.length + ' Zeilen erkannt'}</h3>
      <p className="note" style={{ marginTop: 6 }}>Prüfe die Zeilen und korrigiere Fehler. Nur angehakte Zeilen mit Wort und Übersetzung werden ins Kapitel <b>{c.title}</b> übernommen. Der Beispielsatz ist optional.</p>
      {s.img && <details className="scanpic"><summary>Foto anzeigen</summary><img className="scanimg" src={s.img} alt="Foto der Vokabelseite" /></details>}
      <div className="shead"><span /><span>{LANGN[b.lang]}</span><span>Deutsch</span></div>
      <div id="srows">{s.rows.map((r, i) => <div key={i} className={'srow' + (r.on ? '' : ' off')}>
        <input type="checkbox" checked={r.on} aria-label={'Zeile ' + (i + 1) + ' übernehmen'} onChange={e => { r.on = e.target.checked; r.touched = true; bump(); }} />
        <input type="text" value={r.term} placeholder={LANGN[b.lang]} lang={b.lang} aria-label={LANGN[b.lang] + ', Zeile ' + (i + 1)} onChange={e => set(i, 'term', e.target.value)} />
        <input type="text" value={r.tr} placeholder="Deutsch" aria-label={'Deutsch, Zeile ' + (i + 1)} onChange={e => set(i, 'tr', e.target.value)} />
        <input type="text" className="exi" value={r.ex} placeholder="Beispielsatz (optional)" lang={b.lang} aria-label={'Beispielsatz, Zeile ' + (i + 1)} onChange={e => set(i, 'ex', e.target.value)} />
        {r.dup ? <small className="why">schon im Buch – wird nicht nochmal übernommen</small>
          : r.term.trim() && !r.tr.trim() ? <small className="why">Übersetzung fehlt</small>
          : !r.term.trim() && r.tr.trim() ? <small className="why">Wort fehlt</small>
          : r.other ? <small className="why">gibt es schon mit anderer Übersetzung – anhaken für eine zweite Bedeutung</small> : null}
      </div>)}</div>
      <button className="btn ghost" style={{ marginTop: 12 }} onClick={() => { s.rows.push({ on: false, term: '', tr: '', ex: '' }); bump(); }}>Zeile hinzufügen</button>
    </section>
    <div className="stick"><button className="btn big" id="scapply" onClick={apply}>{n} {n === 1 ? 'Vokabel' : 'Vokabeln'} übernehmen</button></div>
  </>;
}
