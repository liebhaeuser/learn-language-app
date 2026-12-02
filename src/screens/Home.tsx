import { useEffect, useState } from 'react';
import { book, GAMES, hardItems, items, LANGN, loadSet, MODES, prog, store, unlocked, useData } from '../state';
import { go, nav } from '../ui';
import { SpeakBtn, startReview, startRun } from './Run';
import { hasVoice, onSpeechChange, piperReady, wsKnown } from '../lib/speech';
import * as I from '../icons';

export function Home() {
  const d = useData();
  const b = book();
  const all = items(b), tp = prog(all), set = loadSet(b), hard = hardItems(b);
  const [, force] = useState(0);
  useEffect(() => onSpeechChange(() => force(x => x + 1)), []);
  useEffect(() => { document.querySelector('.books .seg[aria-pressed=true]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' }); }, [b.id]);
  const un = GAMES.filter(unlocked).length;
  const noV = wsKnown() && !hasVoice(b.lang);
  if (!d.onboarded) return <Welcome />;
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
    {hard.length > 0 && <section className="card hard">
      <div className="hardh"><h3>Schwierige Wörter</h3><span className="badge">{hard.length}</span></div>
      <p className="note" style={{ margin: '4px 0 10px' }}>{d.settings.lrs.on ? 'Diese Wörter üben wir noch ein bisschen. Beim Üben kommt jedes zweimal dran.' : 'Diese Wörter hattest du schon falsch (die Zahl zeigt, wie oft). Beim Üben kommt jedes zweimal dran.'}</p>
      <ul className="hardl">{hard.slice(0, 5).map(i => <li key={i.id}>
        <div><b lang={b.lang}>{i.term}</b><span>{i.tr}</span></div>
        {d.settings.lrs.on ? <small className="miss calm">noch üben</small> : <small className="miss">{i.miss}×</small>}<SpeakBtn t={i.term} l={b.lang} />
      </li>)}</ul>
      {hard.length > 5 && <p className="note" style={{ margin: '0 0 10px' }}>… und {hard.length - 5} weitere</p>}
      <button className="btn" onClick={() => startReview(hard.slice(0, 8))}>{hard.length > 8 ? 'Die schwierigsten 8 üben' : 'Jetzt üben'}</button>
    </section>}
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

/* First start: pick the book (so nobody starts in the wrong language) and offer the reading helpers. */
function Welcome() {
  const d = useData();
  const [step, setStep] = useState<'book' | 'read'>('book');
  if (step === 'book') return <section className="card welcome">
    <h2>Hallo! Welches Buch brauchst du?</h2>
    <p className="note">Du kannst später jederzeit weitere Bücher anlegen oder wechseln.</p>
    <div className="wbooks">{d.books.map(x =>
      <button key={x.id} className="wbook" onClick={() => { store.update(dd => { dd.bookId = x.id; }); setStep('read'); }}>
        <b>{x.title}</b><span>{LANGN[x.lang]}</span></button>)}
      <button className="wbook other" onClick={() => { store.update(dd => { dd.onboarded = true; }); go('books'); }}>
        <b>Ein anderes Buch</b><span>selbst anlegen</span></button>
    </div>
  </section>;
  return <section className="card welcome">
    <h2>Fällt dir Lesen oder Schreiben manchmal schwer?</h2>
    <p className="note">Dann liest die App mehr vor, zeigt keine Uhr und keine Prozent und macht etwas mehr Abstand zwischen den Buchstaben. Du kannst das in den Einstellungen jederzeit ändern.</p>
    <div className="acts">
      <button className="btn" onClick={() => store.update(dd => { dd.settings.lrs = { ...dd.settings.lrs, on: true, readAll: true, hideTimer: true, readable: true, noPercent: true }; dd.onboarded = true; })}>Ja, manchmal</button>
      <button className="btn ghost" onClick={() => store.update(dd => { dd.onboarded = true; })}>Nein</button>
    </div>
  </section>;
}
