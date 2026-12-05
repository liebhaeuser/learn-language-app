/* Bücher verwalten: beliebig viele Bücher anlegen, umbenennen, wechseln und löschen. */
import { useState } from 'react';
import { items, LANGN, prog, store, useData, type Book, type Lang } from '../state';
import { ask, nav, toast } from '../ui';
import { uid } from '../lib/text';

const LANGS: Lang[] = ['en', 'fr'];

/** Neues, leeres Buch anlegen und gleich auswählen. */
export function createBook(title: string, lang: Lang, firstChapter = 'Kapitel 1'): Book {
  const b: Book = { id: uid(), title, lang, chapters: [{ id: uid(), title: firstChapter, items: [] }] };
  store.update(d => { d.books.push(b); d.bookId = b.id; });
  return b;
}

/** Buch löschen (mit Rückgängig). Das letzte Buch bleibt immer erhalten. */
export function deleteBook(id: string) {
  const d0 = store.get();
  if (d0.books.length <= 1) return;
  const idx = d0.books.findIndex(b => b.id === id);
  if (idx < 0) return;
  const removed = d0.books[idx], set = d0.sets[id], wasActive = d0.bookId === id;
  store.update(d => {
    d.books.splice(idx, 1);
    delete d.sets[id];
    if (d.bookId === id) d.bookId = d.books[Math.max(0, idx - 1)].id;
  });
  toast('Gelöscht: ' + removed.title, 6000, {
    label: 'Rückgängig', fn: () => store.update(d => {
      d.books.splice(Math.min(idx, d.books.length), 0, removed);
      if (set) d.sets[id] = set;
      if (wasActive) d.bookId = id;
    })
  });
}

export function Books() {
  const d = useData();
  const [edit, setEdit] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [title, setTitle] = useState('');
  const [lang, setLang] = useState<Lang>(() => d.books.filter(b => b.lang === 'fr').length > d.books.filter(b => b.lang === 'en').length ? 'fr' : 'en');
  const [first, setFirst] = useState('Kapitel 1');

  const rename = (b: Book) => {
    const t = name.trim();
    if (t && t !== b.title) store.update(() => { b.title = t; });
    setEdit(null);
  };

  return <>
    <h2>Bücher</h2>
    <p className="note" style={{ marginTop: -6 }}>Lege für jedes Schulbuch ein eigenes Buch an. Kapitel, Vokabeln und Lernfortschritt bleiben getrennt.</p>
    <button className="btn" style={{ marginBottom: 16 }} onClick={() => { const f = document.getElementById('newbook'); f?.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => f?.querySelector('input')?.focus({ preventScroll: true }), 350); }}>+ Neues Buch</button>

    <ul className="booklist">{d.books.map(b => {
      const all = items(b), active = b.id === d.bookId;
      return <li key={b.id} className={'card bookc' + (active ? ' on' : '')}>
        {edit === b.id
          ? <form className="add" onSubmit={e => { e.preventDefault(); rename(b); }}>
            <input value={name} onChange={e => setName(e.target.value)} aria-label="Neuer Name" autoFocus required />
            <button className="btn">Speichern</button>
            <button type="button" className="btn ghost" onClick={() => setEdit(null)}>Abbrechen</button>
          </form>
          : <div className="bookh">
            <div><b>{b.title}</b>{active && <span className="badge">aktiv</span>}
              <small>{LANGN[b.lang]} · {b.chapters.length} Kapitel · {all.length} Einträge · {prog(all)}% sicher</small></div>
          </div>}
        {edit !== b.id && <div className="acts">
          {active
            ? <button className="btn" onClick={() => nav('home')}>Lernen</button>
            : <button className="btn" onClick={() => { store.update(dd => { dd.bookId = b.id; }); nav('home'); }}>Öffnen</button>}
          <button className="btn ghost" onClick={() => { store.update(dd => { dd.bookId = b.id; }); nav('words'); }}>Vokabeln</button>
          <span className="minor">
          <button className="btn ghost sm" onClick={() => { setName(b.title); setEdit(b.id); }}>Umbenennen</button>
          {d.books.length > 1 && <button className="btn ghost sm danger" onClick={() =>
            ask('„' + b.title + '“ mit ' + all.length + ' Einträgen löschen?', 'Löschen', () => deleteBook(b.id))}>Löschen</button>}
          </span>
        </div>}
      </li>;
    })}</ul>

    <section className="card" id="newbook">
      <h3>Neues Buch</h3>
      <form className="newbook" onSubmit={e => {
        e.preventDefault();
        const t = title.trim(); if (!t) return;
        if (d.books.some(b => b.title.toLowerCase() === t.toLowerCase())) { toast('Ein Buch mit diesem Namen gibt es schon.'); return; }
        createBook(t, lang, first.trim() || 'Kapitel 1');
        setTitle(''); setFirst('Kapitel 1');
        toast('„' + t + '“ angelegt – jetzt Vokabeln scannen oder eintippen.', 4000);
        nav('words');
      }}>
        <label>Name<input value={title} onChange={e => setTitle(e.target.value)} placeholder="z. B. The New Best Shots 2" required /></label>
        <label>Sprache<select value={lang} onChange={e => setLang(e.target.value as Lang)}>
          {LANGS.map(l => <option key={l} value={l}>{LANGN[l]}</option>)}</select></label>
        <label>Erstes Kapitel<input value={first} onChange={e => setFirst(e.target.value)} placeholder="Kapitel 1" /></label>
        <button className="btn">Buch anlegen</button>
      </form>
    </section>
  </>;
}
