import { useEffect, useState } from 'react';
import { addDays, backupDue, book, moreNew, doneToday, SHOWN_GAMES, goalMet, goalOf, chapterMastered, hardItems, items, suggestChapter, weekDays, WEEK_GOAL, LANGN, loadSet, MODES, nextDue, prog, spellItems, store, streakDays, todayList, today, unlocked, useData } from '../state';
import { go, nav, toast } from '../ui';
import { saveBackup } from '../lib/backup';
import { CHANGELOG, VERSION } from '../changelog';
import { SpeakBtn, startMoreNew, startReview, startRun, startSpell, startToday } from './Run';
import { hasVoice, onSpeechChange, piperReady, wsKnown } from '../lib/speech';
import * as I from '../icons';

export function Home() {
  const d = useData();
  const b = book();
  const all = items(b), tp = prog(all), set = loadSet(b), hard = hardItems(b), spell = spellItems(b);
  const { due, fresh } = todayList(b), sug = suggestChapter(b), nToday = due.length + fresh.length;
  const gd = doneToday(), goal = goalOf(), sd = streakDays(), nd = nextDue(b), lrs = d.settings.lrs.on;
  const met = goalMet(), practised = all.filter(i => (i.level || 0) >= 1).length, calm = lrs && d.settings.lrs.noPercent;
  const [, force] = useState(0);
  useEffect(() => onSpeechChange(() => force(x => x + 1)), []);
  useEffect(() => { document.querySelector('.books .seg[aria-pressed=true]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' }); }, [b.id]);
  const un = SHOWN_GAMES.filter(unlocked).length;
  const noV = wsKnown() && !hasVoice(b.lang);
  if (!d.onboarded) return <Welcome />;
  const books = <div className="books" role="group" aria-label="Buch wählen">{d.books.map(x =>
    <button key={x.id} className="seg" aria-pressed={x.id === b.id} onClick={() => store.update(dd => { dd.bookId = x.id; })}>
      <span>{x.title}</span><small>{LANGN[x.lang]}</small></button>)}
    <button className="seg more" onClick={() => go('books')} aria-label="Bücher verwalten"><I.Books /><small>{d.books.length > 2 ? 'Alle' : 'Bücher'}</small></button></div>;
  if (d.settings.layout === 'kid') {
    // simple layout: three big tiles, no menus
    const mastered = b.chapters.filter(chapterMastered).length, mins = Math.max(2, Math.ceil(nToday * 0.4));
    return <>
      {books}
      <div className="kidtiles">
        <button className="ktile blue" id="kid-learn" onClick={() => (nToday > 0 ? startToday() : moreNew(b).length ? startMoreNew() : startRun())}>
          <b>Lernen</b><span>{nToday > 0 ? 'Heute dran: ' + nToday + (nToday === 1 ? ' Wort' : ' Wörter') + (calm ? '' : ', ca. ' + mins + ' Min.') : moreNew(b).length ? 'Heute ist alles wiederholt. Ein paar neue Wörter?' : 'Heute ist alles wiederholt. Üben geht trotzdem.'}</span></button>
        <button className="ktile coral" id="kid-games" onClick={() => go('games')}>
          <b>Spielen</b><span>{un} von {SHOWN_GAMES.length} Spielen frei</span></button>
        <button className="ktile white" id="kid-path" onClick={() => go('path')}>
          <b>Mein Weg</b><span>{mastered === 0 ? 'Kapitel für Kapitel zum Ziel' : mastered + (mastered === 1 ? ' Kapitel gemeistert' : ' Kapitel gemeistert')}</span></button>
      </div>
      <div className="kidfoot"><button className="linkbtn" id="kid-parents" onClick={() => go('more')}>Für Eltern</button>
        <small>{lrs ? 'Diese Woche: ' + weekDays() + (weekDays() === 1 ? ' Tag' : ' Tage') + ' geübt' : 'Diese Woche: ' + Math.min(weekDays(), WEEK_GOAL) + ' von ' + WEEK_GOAL + ' Tagen'}</small></div>
    </>;
  }
  return <>
    {books}
    {lrs && d.settings.layout === undefined && <section className="card" id="simplehint">
      <p style={{ margin: '0 0 8px' }}>Möchtest du eine einfachere Startseite mit drei großen Knöpfen? <SpeakBtn t="Möchtest du eine einfachere Startseite mit drei großen Knöpfen?" l="de" /></p>
      <div className="acts"><button className="btn sm" id="simpleyes" onClick={() => store.update(dd => { dd.settings.layout = 'kid'; })}>Ja, einfacher</button>
        <button className="btn sm ghost" id="simpleno" onClick={() => store.update(dd => { dd.settings.layout = 'teen'; })}>Nein, so lassen</button></div></section>}
    {backupDue() && <section className="card bkremind" id="bkremind"><p style={{ margin: 0 }}>{d.backup ? 'Die letzte Sicherung ist schon eine Weile her.' : 'Du hast noch keine Sicherung.'} So geht nichts verloren, wenn das Handy kaputtgeht.</p>
      <button className="btn sm" onClick={() => toast('Gespeichert: ' + saveBackup(), 3500)}>Sicherung speichern</button></section>}
    {all.length > 0 && <section className="card today" id="today">
      <div className="hardh"><h3>Heute dran</h3>{sd >= 2 && !calm && <span className="badge calm">{sd} Tage in Folge</span>}</div>
      {nToday > 0 ? <>
        <p className="note" style={{ margin: '4px 0 4px' }}>{[due.length ? due.length + (due.length === 1 ? ' Wort' : ' Wörter') + ' zum Wiederholen' : '', fresh.length ? fresh.length + ' neue' : ''].filter(Boolean).join(' und ')}.{calm ? '' : ' Das dauert ca. ' + Math.max(2, Math.ceil(nToday * 0.4)) + ' Min.'}</p>
        <p className="note small" style={{ margin: '0 0 10px' }}>Neue Wörter schaust du dir erst an. Die anderen kennst du schon, sie werden wiederholt, damit du sie nicht vergisst.</p>
        {b.chapters.length > 1 && <div className="curch">
          <label>Neue Wörter aus <select id="curch" value={b.cur || ''} onChange={e => store.update(dd => { const x = dd.books.find(k => k.id === b.id); if (x) x.cur = e.target.value || undefined; })}>
            <option value="">der Reihe nach</option>{b.chapters.filter(c => c.items.length).map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select></label>
          {sug && <button className="btn ghost sm" id="sugch" onClick={() => store.update(dd => { const x = dd.books.find(k => k.id === b.id); if (x) x.cur = sug.id; })}>Weiter mit {sug.title}?</button>}
        </div>}
        <button className="btn" id="todaybtn" onClick={startToday}>Los – {nToday} {nToday === 1 ? 'Wort' : 'Wörter'}</button>
      </> : <p className="note" style={{ margin: '4px 0 10px' }}>Für heute ist alles wiederholt. Gut gemacht!{nd ? ' Die nächsten Wörter sind ' + (nd === addDays(today(), 1) ? 'morgen' : 'am ' + nd.split('-').reverse().slice(0, 2).join('.') + '.') + ' dran.' : ''}</p>}
      {nToday === 0 && moreNew(b).length > 0 && <button className="btn ghost" id="morenew" style={{ marginBottom: 10 }} onClick={startMoreNew}>{moreNew(b).length === 1 ? 'Ein weiteres neues Wort üben' : moreNew(b).length + ' weitere neue Wörter üben'}</button>}
      <div className="goal" role="img" aria-label={lrs ? 'Heute geübt: ' + gd + ' Wörter' : 'Tagesziel: ' + Math.min(gd, goal) + ' von ' + goal + ' Wörtern'}>
        {!lrs && <div className="bar"><i style={{ width: (met ? 100 : Math.min(100, gd / goal * 100)) + '%' }} /></div>}
        <small>{lrs ? 'Heute geübt: ' + gd + (gd === 1 ? ' Wort' : ' Wörter') : met ? 'Tagesziel geschafft!' : 'Tagesziel: ' + gd + ' von ' + goal + ' Wörtern'}</small>
        <small style={{ display: 'block', marginTop: 4 }}>{lrs ? 'Diese Woche: ' + weekDays() + (weekDays() === 1 ? ' Tag' : ' Tage') + ' geübt' : 'Diese Woche: ' + Math.min(weekDays(), WEEK_GOAL) + ' von ' + WEEK_GOAL + ' Tagen' + (weekDays() >= WEEK_GOAL ? ' – geschafft!' : '')}</small>
      </div>
    </section>}
    <section className="hero">
      <div>
        <h1>{b.title}</h1>
        <p>{all.length} Einträge in {b.chapters.length} Kapiteln</p>
        <div className="acts"><button className="btn big" onClick={() => startRun()}>Weiterlernen</button><button className="btn alt" onClick={() => go('setup')}>Anpassen</button></div>
        <p className="sub">Frei üben: {set.min ? set.min + ' Min.' : '20 Fragen'} · {MODES[set.mode]} · {!all.length ? 'noch keine Vokabeln' : set.all !== false ? 'alle Kapitel' : set.ch.length + ' Kapitel'}</p>
      </div>
      {lrs && d.settings.lrs.noPercent
        ? <div className="ring" style={{ ['--p' as string]: tp }} aria-label={practised + ' Wörter geübt'}><b>{practised}<small>Wörter geübt</small></b></div>
        : <div className="ring" style={{ ['--p' as string]: tp }} aria-label={tp + ' Prozent sicher'}><b>{tp}%<small>sicher</small></b></div>}
    </section>
    {d.seen !== VERSION && <section className="card newv" id="newv"><div><b>Neu in Version {VERSION}</b><small>{CHANGELOG[0].title}</small></div><button className="btn sm" onClick={() => go('news')}>Ansehen</button></section>}
    {spell.length > 0 && <section className="card spellc" id="spellcard">
      <h3>Schreibweise üben</h3>
      <p className="note" style={{ margin: '4px 0 10px' }}>Bei diesen Wörtern kennst du die Bedeutung, nur beim Schreiben rutscht noch ein Buchstabe. Ansehen, anhören, abdecken, schreiben.</p>
      <button className="btn" onClick={() => startSpell(spell.slice(0, 6))}>{spell.length > 6 ? '6 von ' + spell.length + ' üben' : 'Jetzt üben'}</button>
    </section>}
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
        <small>{c.items.length ? (calm ? c.items.filter(i => (i.level || 0) >= 1).length + ' von ' + c.items.length + ' geübt' : p + '% sicher') + ' · antippen zum Üben' : 'noch leer – Vokabeln hinzufügen'}</small>
      </button>;
    })}</div>
    <div className="row2">
      <button className="tile" onClick={() => go('games')}><I.Trophy /><b>Spiele</b><small>{un} von {SHOWN_GAMES.length} freigeschaltet</small></button>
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
    <h2>Fällt dir Lesen oder Schreiben manchmal schwer? <SpeakBtn t="Fällt dir Lesen oder Schreiben manchmal schwer?" l="de" /></h2>
    <p className="note">Dann liest die App mehr vor. Es gibt keine Uhr und keine Prozent. Die Buchstaben haben mehr Abstand. Das kannst du später ändern.</p>
    <div className="acts">
      <button className="btn" onClick={() => store.update(dd => { dd.settings.lrs = { ...dd.settings.lrs, on: true, readAll: true, hideTimer: true, readable: true, noPercent: true }; dd.onboarded = true; })}>Ja, manchmal</button>
      <button className="btn ghost" onClick={() => store.update(dd => { dd.onboarded = true; })}>Nein</button>
    </div>
  </section>;
}
