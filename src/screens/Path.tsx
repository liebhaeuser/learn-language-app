import { useState } from 'react';
import { book, chapterMastered, prog, store, useData, type Chapter } from '../state';
import { go } from '../ui';
import { startRun } from './Run';

/** Learning path: the chapters of the current book as stations. The child taps one to make it the current chapter
    (new words in "Heute dran" come from it) and can practise it right away. */
export function Path() {
  const d = useData(), b = book(), calm = d.settings.lrs.on && d.settings.lrs.noPercent;
  const [all, setAll] = useState(false);
  const chs = b.chapters.filter(c => c.items.length);
  const cur = chs.find(c => c.id === b.cur) || chs.find(c => !chapterMastered(c)) || chs[0];
  const ci = cur ? chs.indexOf(cur) : 0;
  // long books: show a window around the current chapter
  const from = all ? 0 : Math.max(0, ci - 2), to = all ? chs.length : Math.min(chs.length, ci + 6);
  const setCur = (c: Chapter) => store.update(dd => { const x = dd.books.find(k => k.id === b.id); if (x) x.cur = c.id; });
  if (!chs.length) return <><h2>Mein Weg</h2><p className="note">Dieses Buch hat noch keine Vokabeln.</p><button className="btn" onClick={() => go('words')}>Vokabeln hinzufügen</button></>;
  const mastered = chs.filter(chapterMastered).length;
  return <>
    <h2>Mein Weg</h2>
    <p className="note" style={{ marginTop: -6 }}>{b.title} · {mastered} von {chs.length} Kapiteln gemeistert. Tippe ein Kapitel an, dann kommen die neuen Wörter von dort.</p>
    {from > 0 && <button className="btn ghost sm" onClick={() => setAll(true)}>Frühere Kapitel anzeigen ({from})</button>}
    <ol className="pathl">{chs.slice(from, to).map((c, k) => {
      const done = chapterMastered(c), isCur = c === cur, p = prog(c.items), n = c.items.filter(i => !i.optional).length;
      const sub = done ? 'Gemeistert' : isCur ? 'Hier lernst du gerade' : calm ? c.items.filter(i => (i.level || 0) >= 1).length + ' von ' + n + ' geübt' : p + '% sicher';
      return <li key={c.id} className={'pnode' + (k % 2 ? ' r' : '')}>
        <button className={'pdot' + (done ? ' done' : isCur ? ' cur' : '')} aria-pressed={isCur} aria-label={c.title + ': ' + sub} onClick={() => setCur(c)}>{done ? '✓' : from + k + 1}</button>
        <span><b>{c.title}</b><small>{sub}</small></span>
      </li>;
    })}</ol>
    {to < chs.length && <button className="btn ghost sm" onClick={() => setAll(true)}>Weitere Kapitel anzeigen ({chs.length - to})</button>}
    {cur && <div className="pathgo"><button className="btn big" id="pathgo" onClick={() => startRun(cur.items.slice())}>{cur.title} üben</button></div>}
  </>;
}
