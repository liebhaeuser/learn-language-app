import { useEffect, useSyncExternalStore } from 'react';
import { book, items, LANGN, store } from '../state';
import { nav, setGuard, toast } from '../ui';
import { isSent, norm, uid } from '../lib/text';
import { parseOCR } from '../lib/scanParse';
import { prepImage, recognize } from '../lib/ocr';
import { warmAudio } from '../lib/speech';

interface Row { on: boolean; term: string; tr: string; ex: string; touched?: boolean }
interface ScanState { chap: string; state: 'ocr' | 'review' | 'error'; prog: number; msg: string; img: string | null; rows: Row[] }
let SCAN: ScanState | null = null;
let sv = 0; const subs = new Set<() => void>();
const bump = () => { sv++; subs.forEach(f => f()); };
const useScan = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => sv);
const toRows = (r: { term: string; tr: string; ex?: string }[]): Row[] => r.map(x => ({ on: !!(x.term && x.tr), term: x.term || '', tr: x.tr || '', ex: x.ex || '' }));

export function scanFromRows(rows: { term: string; tr: string; ex?: string }[], chap: string) {
  SCAN = { chap, state: 'review', prog: 1, msg: '', img: null, rows: toRows(rows) };
  bump(); nav('scan');
}
export async function scanFromFile(file: File, chap: string) {
  const b = book();
  const me: ScanState = { chap, state: 'ocr', prog: 0, msg: 'Bild wird vorbereitet …', img: URL.createObjectURL(file), rows: [] };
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
    me.state = 'error'; me.msg = (e as Error)?.message || 'Die Texterkennung ist fehlgeschlagen.'; bump();
  }
}
function cancel() { if (SCAN?.img) URL.revokeObjectURL(SCAN.img); SCAN = null; bump(); nav('words'); }
function apply() {
  if (!SCAN) return;
  const b = book(), c = b.chapters.find(x => x.id === SCAN!.chap) || b.chapters[0];
  const have = new Set(items(b).map(i => norm(i.term)));
  let n = 0, dup = 0; const added: string[] = [];
  store.update(() => {
    for (const r of SCAN!.rows) {
      const term = r.term.trim(), tr = r.tr.trim();
      if (!r.on || !term || !tr) continue;
      if (have.has(norm(term))) { dup++; continue; }
      const ex = r.ex.trim();
      c.items.push({ id: uid(), kind: isSent(term) ? 'sentence' : 'word', term, tr, level: 0, ...(ex ? { ex } : {}) });
      have.add(norm(term)); added.push(term); n++;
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
  useEffect(() => { setGuard(null); }, []);
  if (!SCAN) return null;
  const s = SCAN, b = book(), c = b.chapters.find(x => x.id === s.chap) || b.chapters[0];
  const top = <div className="runtop"><button className="btn ghost" onClick={cancel}>Abbrechen</button><h2 style={{ margin: 0 }}>Seite scannen</h2></div>;
  if (s.state === 'ocr') return <>{top}<section className="card">
    {s.img && <img className="scanimg" src={s.img} alt="Foto der Vokabelseite" />}
    <p aria-live="polite">{s.msg}</p><div className="bar"><i style={{ width: Math.round(s.prog * 100) + '%' }} /></div>
  </section></>;
  if (s.state === 'error') return <>{top}<section className="card"><h3>Das hat nicht geklappt</h3><p>{s.msg}</p>
    <p className="note">Die Texterkennung lädt beim ersten Mal ihre Sprachdaten aus dem Internet. Prüfe die Verbindung und versuche es nochmal – oder füge die Vokabeln als Text ein.</p>
    <div className="acts"><button className="btn ghost" onClick={cancel}>Zurück</button></div></section></>;
  const n = s.rows.filter(r => r.on && r.term && r.tr).length;
  const set = (i: number, k: 'term' | 'tr' | 'ex', v: string) => {
    const r = s.rows[i]; r[k] = v;
    if (k !== 'ex' && r.term.trim() && r.tr.trim() && !r.touched) { r.on = true; r.touched = true; }
    bump();
  };
  return <>{top}
    <section className="card"><h3>{s.rows.length} Zeilen erkannt</h3>
      <p className="note" style={{ marginTop: 6 }}>Prüfe die Zeilen und korrigiere Fehler. Nur angehakte Zeilen mit Wort und Übersetzung werden ins Kapitel <b>{c.title}</b> übernommen. Der Beispielsatz ist optional.</p>
      {s.img && <details className="scanpic"><summary>Foto anzeigen</summary><img className="scanimg" src={s.img} alt="Foto der Vokabelseite" /></details>}
      <div className="shead"><span /><span>{LANGN[b.lang]}</span><span>Deutsch</span></div>
      <div id="srows">{s.rows.map((r, i) => <div key={i} className={'srow' + (r.on ? '' : ' off')}>
        <input type="checkbox" checked={r.on} aria-label={'Zeile ' + (i + 1) + ' übernehmen'} onChange={e => { r.on = e.target.checked; r.touched = true; bump(); }} />
        <input type="text" value={r.term} lang={b.lang} aria-label={LANGN[b.lang] + ', Zeile ' + (i + 1)} onChange={e => set(i, 'term', e.target.value)} />
        <input type="text" value={r.tr} aria-label={'Deutsch, Zeile ' + (i + 1)} onChange={e => set(i, 'tr', e.target.value)} />
        <input type="text" className="exi" value={r.ex} placeholder="Beispielsatz (optional)" lang={b.lang} aria-label={'Beispielsatz, Zeile ' + (i + 1)} onChange={e => set(i, 'ex', e.target.value)} />
      </div>)}</div>
      <button className="btn ghost" style={{ marginTop: 12 }} onClick={() => { s.rows.push({ on: false, term: '', tr: '', ex: '' }); bump(); }}>Zeile hinzufügen</button>
    </section>
    <div className="stick"><button className="btn big" id="scapply" onClick={apply}>{n} {n === 1 ? 'Vokabel' : 'Vokabeln'} übernehmen</button></div>
  </>;
}
