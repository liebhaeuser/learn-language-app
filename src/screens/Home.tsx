import { useEffect, useState } from 'react';
import { book, GAMES, items, LANGN, loadSet, MODES, prog, store, unlocked, useData } from '../state';
import { go, nav } from '../ui';
import { startRun } from './Run';
import { hasVoice, onSpeechChange, piperReady, wsKnown } from '../lib/speech';
import * as I from '../icons';

export function Home() {
  const d = useData();
  const b = book();
  const all = items(b), tp = prog(all), set = loadSet(b);
  const [, force] = useState(0);
  useEffect(() => onSpeechChange(() => force(x => x + 1)), []);
  useEffect(() => { document.querySelector('.books .seg[aria-pressed=true]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' }); }, [b.id]);
  const un = GAMES.filter(unlocked).length;
  const noV = wsKnown() && !hasVoice(b.lang);
  return <>
    <div className="books" role="group" aria-label="Buch wählen">{d.books.map(x =>
      <button key={x.id} className="seg" aria-pressed={x.id === b.id} onClick={() => store.update(dd => { dd.bookId = x.id; })}>
        <span>{x.title}</span><small>{LANGN[x.lang]}</small></button>)}
      <button className="seg more" onClick={() => go('books')} aria-label="Bücher verwalten"><I.Books /><small>{d.books.length > 2 ? 'Alle' : 'Bücher'}</small></button></div>
    <section className="hero">
      <div>
        <h1>{b.title}</h1>
        <p>{all.length} Einträge in {b.chapters.length} Kapiteln</p>
        <div className="acts"><button className="btn big" onClick={() => startRun()}>Weiterlernen</button><button className="btn alt" onClick={() => go('setup')}>Anpassen</button></div>
        <p className="sub">{set.min} Min. · {MODES[set.mode]} · {!all.length ? 'noch keine Vokabeln' : set.all !== false ? 'alle Kapitel' : set.ch.length + ' Kapitel'}</p>
      </div>
      <div className="ring" style={{ ['--p' as string]: tp }} aria-label={tp + ' Prozent gelernt'}><b>{tp}%<small>gelernt</small></b></div>
    </section>
    <div className="chs">{b.chapters.map(c => {
      const p = prog(c.items);
      return <button key={c.id} className="ch" onClick={() => c.items.length ? startRun(c.items.slice()) : nav('words')}>
        <div className="chh"><b>{c.title}</b><span>{c.items.length}</span></div>
        <div className="bar"><i style={{ width: p + '%' }} /></div>
        <small>{c.items.length ? p + '% gelernt · antippen zum Üben' : 'noch leer – Vokabeln hinzufügen'}</small>
      </button>;
    })}</div>
    <div className="row2">
      <button className="tile" onClick={() => go('games')}><I.Trophy /><b>Spiele</b><small>{un} von 4 freigeschaltet</small></button>
      <button className="tile" onClick={() => go('words')}><I.List /><b>Vokabeln</b><small>scannen und ergänzen</small></button>
    </div>
    {noV && !piperReady(b.lang) && <div className="card" style={{ marginTop: 16 }}><b>Keine Stimme für {LANGN[b.lang]}</b>
      <p className="note" style={{ marginTop: 6 }}>Lade in den Einstellungen die Piper-Stimme – dann wird auch ohne Internet gut vorgelesen.</p>
      <button className="btn" onClick={() => go('settings')}>Zu den Einstellungen</button></div>}
  </>;
}
