import type { JSX } from 'react';
import { useEffect, useRef, useState } from 'react';
import { startFresh, useData, useHealth } from './state';
import { saveBackup } from './lib/backup';
import { ask, askSig, go, toast, initNav, plusSig, toastSig, updateSig, viewSig, type View } from './ui';
import * as I from './icons';
import { Home } from './screens/Home';
import { Setup } from './screens/Setup';
import { Run, Result, resumeRun } from './screens/Run';
import { Words } from './screens/Words';
import { Scan } from './screens/Scan';
import { Games, GameScreen } from './screens/Games';
import { Settings } from './screens/Settings';
import { Books } from './screens/Books';
import { News } from './screens/News';
import { More } from './screens/More';
import { Path } from './screens/Path';

/** Starting over overwrites what is stored, so ask first. */
const confirmFresh = () => ask('Wirklich neu starten? Die gespeicherten Vokabeln und Punkte auf diesem Gerät werden dabei überschrieben.', 'Daten löschen', () => void startFresh().then(ok => { if (!ok) toast('Die Sicherheitskopie ging nicht – darum bleiben deine Daten unverändert. Speicher auf dem Gerät freigeben und nochmal versuchen.', 8000); }));

type Tab = [View, string, () => JSX.Element];
/** Compact layout (older learners): today, path, games, words, more. Simple layout (children): start, games, my way. */
const TABS_TEEN: Tab[] = [['home', 'Heute', I.Home], ['path', 'Pfad', I.Path], ['games', 'Spiele', I.Trophy], ['words', 'Vokabeln', I.List], ['more', 'Mehr', I.More]];
const TABS_KID: Tab[] = [['home', 'Start', I.Home], ['games', 'Spiele', I.Trophy], ['path', 'Mein Weg', I.Path]];
/** Page titles for the browser tab and screen readers. */
const TITLES: Record<string, string> = { home: 'Heute', path: 'Mein Weg', games: 'Spiele', words: 'Vokabeln', more: 'Mehr', setup: 'Frei üben', scan: 'Scannen', settings: 'Einstellungen', books: 'Bücher', news: 'Was ist neu', run: 'Lernen', result: 'Ergebnis', game: 'Spiel' };
/** Screens that belong to the "Mehr" tab. */
const MORE_VIEWS: View[] = ['setup', 'scan', 'settings', 'books', 'news', 'more'];

export function App() {
  const d = useData();
  const view = viewSig.use();
  const t = toastSig.use();
  const a = askSig.use();
  const plus = plusSig.use();
  const upd = updateSig.use();
  const hl = useHealth();
  const [plusList, setPlusList] = useState<{ id: number; n: number }[]>([]);

  useEffect(() => { const resumed = resumeRun(); initNav(resumed || 'home', !!resumed); }, []);
  useEffect(() => { document.body.dataset.view = view; }, [view]);
  // new screen: update the page title and move the focus to the content (not into a question or a game, they manage their own focus)
  const firstView = useRef(true);
  useEffect(() => {
    document.title = (TITLES[view] || 'App') + ' – Vokabeltraining';
    if (firstView.current) { firstView.current = false; return; }
    if (view === 'result') { const h = document.querySelector<HTMLElement>('#main h2'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); return; } }
    if (view !== 'run' && view !== 'game') document.getElementById('main')?.focus({ preventScroll: true });
  }, [view]);
  // dialog: remember the focused element and give the focus back when it closes
  const lastFocus = useRef<HTMLElement | null>(null);
  if (a && !lastFocus.current) lastFocus.current = document.activeElement as HTMLElement | null;   // read while the opener still has the focus (the dialog's autoFocus comes later)
  useEffect(() => {
    if (a) return;
    const el = lastFocus.current; lastFocus.current = null;
    if (el && document.contains(el) && el !== document.body) el.focus({ preventScroll: true });
  }, [a]);
  // Escape closes the confirmation dialog
  useEffect(() => { if (!a) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') askSig.set(null); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [a]);
  const lrsRead = d.settings.lrs.on && d.settings.lrs.readable;
  useEffect(() => { document.body.classList.toggle('lrs-read', lrsRead); }, [lrsRead]);
  const calm = d.settings.lrs.on && d.settings.lrs.noPercent;
  useEffect(() => { document.body.classList.toggle('lrs-calm', calm); }, [calm]);
  useEffect(() => {
    if (!plus) return;
    setPlusList(l => [...l, plus]);
    const tm = setTimeout(() => setPlusList(l => l.filter(p => p.id !== plus.id)), 1000);
    return () => clearTimeout(tm);
  }, [plus]);

  const kid = d.settings.layout === 'kid', tabs = kid ? TABS_KID : TABS_TEEN;
  let screen: JSX.Element;
  switch (view) {
    case 'setup': screen = <Setup />; break;
    case 'run': screen = <Run />; break;
    case 'result': screen = <Result />; break;
    case 'words': screen = <Words />; break;
    case 'scan': screen = <Scan />; break;
    case 'games': screen = <Games />; break;
    case 'game': screen = <GameScreen />; break;
    case 'settings': screen = <Settings />; break;
    case 'books': screen = <Books />; break;
    case 'news': screen = <News />; break;
    case 'more': screen = <More />; break;
    case 'path': screen = <Path />; break;
    default: screen = <Home />;
  }
  return <>
    <header className="top" inert={a ? true : undefined}><div className="wrap">
      <button className="brand" onClick={() => go('home')}><I.Logo />Vokabeltraining</button>
      <div className="topr">
        <div className="pts" id="pts"><I.Star /><b id="ptsN">{d.points}</b><span className="sr"> Punkte</span>
          {plusList.map(p => <span key={p.id} className="plus">+{p.n}</span>)}</div>
        {!kid && <button className="gear" aria-label="Einstellungen" aria-current={view === 'settings' ? 'page' : undefined} onClick={() => go('settings')}><I.Gear /></button>}
      </div>
    </div></header>
    {(hl.load || hl.saveFailed || hl.otherTab) && <div className="healthbar" role="alert" id="healthbar" inert={a ? true : undefined}>
      {hl.load === 'io' && <><span>Die gespeicherten Daten konnten nicht gelesen werden. Es wird nichts überschrieben.</span><button className="btn sm" onClick={() => location.reload()}>Neu laden</button><button className="btn sm ghost" onClick={confirmFresh}>Trotzdem neu starten</button></>}
      {hl.load === 'invalid' && <><span>Die gespeicherten Daten sind beschädigt. Eine Kopie wurde aufgehoben. Es wird nichts überschrieben.</span><button className="btn sm" onClick={() => location.reload()}>Neu laden</button><button className="btn sm ghost" onClick={confirmFresh}>Trotzdem neu starten</button></>}
      {!hl.load && hl.saveFailed && <><span>Speichern hat nicht geklappt. Bitte jetzt eine Sicherung speichern.</span><button className="btn sm" onClick={() => toast('Gespeichert: ' + saveBackup(), 3500)}>Sicherung speichern</button></>}
      {!hl.load && !hl.saveFailed && hl.otherTab && <><span>Die App ist noch in einem anderen Fenster offen. Lade neu, damit nichts überschrieben wird.</span><button className="btn sm" onClick={() => location.reload()}>Neu laden</button></>}
    </div>}
    <main id="main" className="wrap" tabIndex={-1} inert={a ? true : undefined}>{screen}</main>
    {upd && view !== 'run' && <div className="updbar" role="status" id="updbar" inert={a ? true : undefined}><span>Neue Version verfügbar</span><button className="btn sm" onClick={upd.apply}>Aktualisieren</button></div>}
    <div className="sr-live" role="status" aria-live="polite">{t ? t.text : ''}</div>
    <div className={'toast' + (t ? ' on' : '')}>{t && <><span>{t.text}</span>{t.act && <button className="tbtn" onClick={() => { toastSig.set(null); t.act!.fn(); }}>{t.act.label}</button>}</>}</div>
    {a && <div className="modal" onClick={e => { if (e.target === e.currentTarget) askSig.set(null); }}>
      <div className="card" role="dialog" aria-modal="true" aria-labelledby="dlgt"><p id="dlgt">{a.text}</p>
        <div className="acts">{a.soft
          ? <><button className="btn" autoFocus onClick={() => askSig.set(null)}>{a.no}</button><button className="btn ghost" onClick={() => { askSig.set(null); a.fn(); }}>{a.yes}</button></>
          : <><button className={'btn' + (a.danger ? ' red' : '')} autoFocus={!a.danger} onClick={() => { askSig.set(null); a.fn(); }}>{a.yes}</button><button className="btn ghost" autoFocus={a.danger} onClick={() => askSig.set(null)}>{a.no}</button></>}</div>
      </div></div>}
    <nav className="tabs" aria-label="Hauptmenü" inert={a ? true : undefined}>
      {tabs.map(([v, label, Ico]) => <button key={v} data-tab={v} aria-current={view === v || (v === 'more' && MORE_VIEWS.includes(view)) ? 'page' : undefined} onClick={() => go(v)}><Ico />{label}</button>)}
    </nav>
  </>;
}
