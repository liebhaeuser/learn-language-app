import { useRef, useState } from 'react';
import { book, LANGN, prog, store, sureLevel, today, useData, type Book, type Chapter, type Item } from '../state';
import { ask, nav, toast } from '../ui';
import { isSent, norm, uid } from '../lib/text';
import { warmAudio } from '../lib/speech';
import { parseFile, parseText, splitLine } from '../lib/scanParse';
import { SpeakBtn } from './Run';
import { scanFromFile, scanFromRows, takeOpenPaste } from './Scan';
import * as I from '../icons';
/** Tooltip for the level dots: how sure the word is today, and that it needs a refresh when overdue. */
const sureTitle = (i: Item) => { const l = i.level || 0, sv = sureLevel(i); return 'Sicher: ' + sv + ' von 5' + (sv < l ? ' (zuletzt ' + l + ') – bald wieder üben' : ''); };

const PAGE = 30;
export function Words() {
  useData();
  const b = book();
  const [target, setTarget] = useState(b.chapters[0]?.id || '');
  const [paste, setPaste] = useState(takeOpenPaste);
  const [pasteText, setPasteText] = useState('');
  // long chapters (100+ entries) show only the first PAGE entries, so the list stays fast and short; more on demand
  const [shown, setShown] = useState<Record<string, number>>({});
  const chap = b.chapters.find(c => c.id === target) ? target : b.chapters[0]?.id;
  const pasteRef = useRef<HTMLTextAreaElement>(null);
  const [editId, setEditId] = useState('');
  const [q, setQ] = useState('');
  const [addKey, setAddKey] = useState(0);   // changes after "add anyway" so the add form is emptied
  const needle = norm(q.trim());
  const hit = (i: Item) => !needle || norm(i.term).includes(needle) || norm(i.tr).includes(needle) || norm(i.ex || '').includes(needle);

  const onFile = (f?: File | null) => { if (f) scanFromFile(f, chap); };
  /** Text or CSV file with one entry per line; opens the same review list as a scan. */
  const onTextFile = async (f?: File | null) => {
    if (!f) return;
    if (f.size > 2e6) { toast('Die Datei ist zu groß.'); return; }
    const buf = await f.arrayBuffer();
    let txt: string;
    // UTF-8 first; files saved by Excel on Windows are often Windows-1252
    try { txt = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { txt = new TextDecoder('windows-1252').decode(buf); }
    const rows = parseFile(f.name, txt);
    if (!rows.length) { toast('Keine Vokabeln in der Datei gefunden. Eine pro Zeile, z. B. „la rue - die Straße“.', 4000); return; }
    scanFromRows(rows, chap);
  };
  const del = (cid: string, id: string) => {
    const c = b.chapters.find(x => x.id === cid)!; const idx = c.items.findIndex(i => i.id === id); const it = c.items[idx];
    store.update(() => { c.items.splice(idx, 1); });
    toast('Gelöscht: ' + it.term, 5000, { label: 'Rückgängig', fn: () => store.update(() => { c.items.splice(Math.min(idx, c.items.length), 0, it); }) });
  };
  const add = (cid: string, term: string, tr: string) => {
    const c = b.chapters.find(x => x.id === cid); if (!c) return false;
    const dup = b.chapters.flatMap(x => x.items).find(i => norm(i.term) === norm(term));
    const doAdd = () => {
      store.update(() => { c.items.push({ id: uid(), kind: isSent(term) ? 'sentence' : 'word', term, tr, level: 0, added: today() }); });
      setShown(s => ({ ...s, [cid]: Infinity }));   // show the new entry at the end of the list
      void warmAudio([term], b.lang);
      toast('Hinzugefügt: ' + term);
    };
    if (dup) {
      // the same word with another meaning is fine (after asking); the very same pair is not
      if (norm(dup.tr) === norm(tr)) { toast('„' + term + '“ ist schon im Buch.'); return false; }
      ask('„' + term + '“ gibt es schon mit der Übersetzung „' + dup.tr + '“. Als zweite Bedeutung „' + tr + '“ hinzufügen?', 'Hinzufügen', () => { doAdd(); setAddKey(k => k + 1); }, 'Abbrechen');
      return false;
    }
    doAdd();
    return true;
  };

  return <>
    <div className="wordsh"><h2>Vokabeln · {b.title.replace(/ (\S{1,3})$/, '\u00a0$1')}</h2><button className="btn ghost sm" onClick={() => nav('books')}>Buch wechseln</button></div>
    <section className="card scan">
      <h3>Seite scannen</h3>
      <p>Fotografiere eine Vokabelseite oder importiere eine Textdatei. Die App erkennt Wort, Beispielsatz und Übersetzung – du prüfst alles, bevor es gespeichert wird.</p>
      <div className="add scanbar">
        <select id="scanch" aria-label="Ziel-Kapitel" value={chap} onChange={e => setTarget(e.target.value)}>
          {b.chapters.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select>
        <label className="btn" htmlFor="scanf">Foto aufnehmen</label>
        <input type="file" id="scanf" accept="image/*" capture="environment" className="sr" onChange={e => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
        <label className="btn ghost" htmlFor="scanf2">Bild wählen</label>
        <input type="file" id="scanf2" accept="image/*" className="sr" onChange={e => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
        <label className="btn ghost" htmlFor="txtf">Datei importieren</label>
        <input type="file" id="txtf" accept=".txt,.csv,.tsv,text/plain,text/csv" className="sr" onChange={e => { void onTextFile(e.target.files?.[0]); e.target.value = ''; }} />
        <button className="btn ghost" onClick={() => { setPaste(true); setTimeout(() => pasteRef.current?.focus(), 30); }}>Text einfügen</button>
        <button className="btn ghost" onClick={() => {
          const sec = document.getElementById('ch-' + chap); const inp = sec?.querySelector<HTMLInputElement>('input[name=term]');
          sec?.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => inp?.focus({ preventScroll: true }), 350);
        }}>Wort eintippen</button>
      </div>
      {paste && <form id="pasteform" onSubmit={e => {
        e.preventDefault();
        const rows = parseText(pasteText);
        if (!rows.length) { toast('Keine Vokabeln erkannt. Eine pro Zeile, z. B. „la rue - die Straße“.', 4000); return; }
        setPasteText(''); setPaste(false); scanFromRows(rows, chap);
      }}><textarea ref={pasteRef} rows={6} value={pasteText} onChange={e => setPasteText(e.target.value)} aria-label="Vokabeln als Text"
        placeholder={b.lang === 'en' ? 'Eine Vokabel pro Zeile, z. B.\nthe pencil - der Bleistift\nthe ruler = das Lineal' : 'Eine Vokabel pro Zeile, z. B.\nla rue - die Straße\nle vélo = das Fahrrad'} /><button className="btn">Zeilen erkennen</button></form>}
    </section>

    <div className="wsearch"><input id="wsearch" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Wörter suchen" aria-label="Wörter suchen" /></div>
    {needle && !b.chapters.some(c => c.items.some(hit)) && <p className="note">Nichts gefunden.</p>}
    {b.chapters.map((c, ci) => (needle && !c.items.some(hit)) ? null : <section key={c.id} id={'ch-' + c.id} className="card"><ChapterHead b={b} c={c} i={ci} />
      <ul className="wl">{(needle ? c.items.filter(hit) : c.items.slice(0, shown[c.id] ?? PAGE)).map(i => editId === i.id
        ? <li key={i.id} className="editrow"><EditRow b={b} c={c} i={i} onClose={() => setEditId('')} /></li>
        : <li key={i.id}>
        <span className={'k ' + i.kind}>{i.kind === 'sentence' ? 'Satz' : 'Wort'}</span>
        <span className="t" lang={b.lang}>{i.term}</span>
        <span className="tr">{i.tr}{i.ex && <small className="ex" lang={b.lang}>{i.ex}</small>}<span className="lv" title={sureTitle(i)} aria-label={sureTitle(i)}>{[1, 2, 3, 4, 5].map(k => <i key={k} className={sureLevel(i) >= k ? 'on' : (i.level || 0) >= k ? 'fade' : ''} />)}</span>{(i.miss || 0) > 0 && (i.level || 0) <= 2 && <small className="miss">schwierig · {i.miss}× falsch</small>}</span>
        <SpeakBtn t={i.term} l={b.lang} />
        <button className="ico" aria-label={i.term + ' bearbeiten'} onClick={() => setEditId(i.id)}><I.Edit /></button>
        <button className="ico del" aria-label={i.term + ' löschen'} onClick={() => del(c.id, i.id)}><I.X /></button>
      </li>)}</ul>
      {!needle && c.items.length > (shown[c.id] ?? PAGE) && <button className="btn ghost more" onClick={() => setShown(s => ({ ...s, [c.id]: (s[c.id] ?? PAGE) + PAGE }))}>Weitere anzeigen (noch {c.items.length - (shown[c.id] ?? PAGE)})</button>}
      <AddForm key={c.id + ':' + addKey} lang={b.lang} onAdd={(t, tr) => add(c.id, t, tr)} />
    </section>)}

    <section className="card"><h3>Neues Kapitel</h3>
      <form className="add" id="addchap" style={{ marginTop: 10 }} onSubmit={e => {
        e.preventDefault(); const f = e.currentTarget; const t = (f.elements.namedItem('t') as HTMLInputElement).value.trim();
        if (!t) return;
        const id = uid();
        store.update(() => { b.chapters.push({ id, title: t, items: [] }); }); f.reset();
        setTarget(id); toast('„' + t + '“ angelegt');
        setTimeout(() => document.getElementById('ch-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
      }}><input name="t" placeholder="z. B. Unité 3" required aria-label="Kapitelname" /><button className="btn">Anlegen</button></form>
    </section>
  </>;
}

/** Edit one entry in place: the learning progress stays; the entry can also move to another chapter. */
function EditRow({ b, c, i, onClose }: { b: Book; c: Chapter; i: Item; onClose: () => void }) {
  const [term, setTerm] = useState(i.term), [tr, setTr] = useState(i.tr), [ex, setEx] = useState(i.ex || ''), [cid, setCid] = useState(c.id);
  const save = () => {
    const t = term.trim(), r = tr.trim(), e = ex.trim();
    if (!t || !r) { toast(!t ? 'Bitte das Wort eintragen.' : 'Bitte die Übersetzung eintragen.'); return; }
    const changed = t !== i.term;
    const apply = () => {
      store.update(() => {
        i.term = t; i.tr = r; if (e) i.ex = e; else delete i.ex;
        i.kind = isSent(t) ? 'sentence' : 'word';
        if (cid !== c.id) { const from = c.items.indexOf(i); const to = b.chapters.find(x => x.id === cid); if (from >= 0 && to) { c.items.splice(from, 1); to.items.push(i); } }
      });
      if (changed) void warmAudio([t], b.lang);
      toast('Gespeichert: ' + t); onClose();
    };
    const dup = b.chapters.flatMap(x => x.items).find(x => x !== i && norm(x.term) === norm(t) && norm(x.tr) === norm(r));
    if (dup) { toast('„' + t + '“ mit dieser Übersetzung gibt es schon.'); return; }
    apply();
  };
  return <form className="add editform" onSubmit={e => { e.preventDefault(); save(); }}>
    <input value={term} onChange={e => setTerm(e.target.value)} aria-label={LANGN[b.lang]} lang={b.lang} autoFocus />
    <input value={tr} onChange={e => setTr(e.target.value)} aria-label="Deutsch" />
    <input value={ex} onChange={e => setEx(e.target.value)} aria-label="Beispielsatz (freiwillig)" placeholder="Beispielsatz (freiwillig)" lang={b.lang} />
    <select value={cid} onChange={e => setCid(e.target.value)} aria-label="Kapitel">{b.chapters.map(x => <option key={x.id} value={x.id}>{x.title}</option>)}</select>
    <button className="btn">Speichern</button>
    <button type="button" className="btn ghost" onClick={onClose}>Abbrechen</button>
  </form>;
}

function AddForm({ lang, onAdd }: { lang: 'fr' | 'en'; onAdd: (t: string, tr: string) => boolean }) {
  const [t, setT] = useState(''); const [tr, setTr] = useState('');
  return <form className="add" noValidate onSubmit={e => {
    e.preventDefault();
    let a = t.trim(), b = tr.trim();
    // everything typed into the first field ("the pencil der Bleistift" / "the ruler - das Lineal")
    if (a && !b) { const s = splitLine(a); if (s.term && s.tr) { a = s.term; b = s.tr; } }
    if (!a || !b) { toast(!a ? 'Bitte das Wort eintragen.' : 'Bitte die deutsche Übersetzung eintragen.'); return; }
    if (onAdd(a, b)) { setT(''); setTr(''); }
  }}>
    <input name="term" value={t} onChange={e => setT(e.target.value)} placeholder={LANGN[lang]} aria-label={LANGN[lang]} lang={lang} />
    <input name="tr" value={tr} onChange={e => setTr(e.target.value)} placeholder="Deutsch" aria-label="Deutsch" />
    <button className="btn">Hinzufügen</button>
  </form>;
}

/* Chapter (unit) header with rename, move and delete actions. */
function ChapterHead({ b, c, i }: { b: Book; c: Chapter; i: number }) {
  const [edit, setEdit] = useState(false);
  const [name, setName] = useState(c.title);
  const n = b.chapters.length;
  const move = (dir: -1 | 1) => store.update(() => {
    const j = i + dir; if (j < 0 || j >= n) return;
    [b.chapters[i], b.chapters[j]] = [b.chapters[j], b.chapters[i]];
  });
  const remove = () => {
    const doIt = () => {
      const idx = b.chapters.indexOf(c); if (idx < 0) return;
      store.update(() => { b.chapters.splice(idx, 1); });
      toast('Gelöscht: ' + c.title, 6000, { label: 'Rückgängig', fn: () => store.update(() => { b.chapters.splice(Math.min(idx, b.chapters.length), 0, c); }) });
    };
    if (c.items.length) ask('„' + c.title + '“ mit ' + c.items.length + ' Einträgen löschen?', 'Löschen', doIt); else doIt();
  };
  if (edit) return <form className="add chedit" onSubmit={e => {
    e.preventDefault(); const t = name.trim();
    if (t && t !== c.title) store.update(() => { c.title = t; });
    setEdit(false);
  }}>
    <input value={name} onChange={e => setName(e.target.value)} aria-label="Neuer Kapitelname" autoFocus required />
    <button className="btn">Speichern</button>
    <button type="button" className="btn ghost" onClick={() => { setName(c.title); setEdit(false); }}>Abbrechen</button>
  </form>;
  return <div className="chhead">
    <h3>{c.title}{c.items.filter(x => !x.optional).length >= 5 && prog(c.items) >= 80 && <span className="badge calm stamp"> Gemeistert</span>}</h3>
    <div className="chtools">
      <button className="ico" aria-label={c.title + ' nach oben'} disabled={i === 0} onClick={() => move(-1)}><I.Up /></button>
      <button className="ico" aria-label={c.title + ' nach unten'} disabled={i === n - 1} onClick={() => move(1)}><I.Down /></button>
      <button className="ico" aria-label={c.title + ' umbenennen'} onClick={() => { setName(c.title); setEdit(true); }}><I.Edit /></button>
      {n > 1 && <button className="ico del" aria-label={c.title + ' löschen'} onClick={remove}><I.Trash /></button>}
    </div>
  </div>;
}
