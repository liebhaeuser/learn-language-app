import type { JSX } from 'react';
import { useEffect, useState } from 'react';
import { useData } from './state';
import { askSig, go, initNav, plusSig, toastSig, updateSig, viewSig, type View } from './ui';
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

const TABS: [View, string, () => JSX.Element][] = [['home', 'Start', I.Home], ['setup', 'Lernen', I.Learn], ['games', 'Spiele', I.Trophy], ['words', 'Vokabeln', I.List]];

export function App() {
  const d = useData();
  const view = viewSig.use();
  const t = toastSig.use();
  const a = askSig.use();
  const plus = plusSig.use();
  const upd = updateSig.use();
  const [plusList, setPlusList] = useState<{ id: number; n: number }[]>([]);

  useEffect(() => { const resumed = resumeRun(); initNav(resumed ? 'run' : 'home', resumed); }, []);
  useEffect(() => { document.body.dataset.view = view; }, [view]);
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
    default: screen = <Home />;
  }
  return <>
    <header className="top"><div className="wrap">
      <button className="brand" onClick={() => go('home')}><I.Logo />Vokabeltraining</button>
      <div className="topr">
        <div className="pts" id="pts"><I.Star /><b id="ptsN">{d.points}</b><span className="sr"> Punkte</span>
          {plusList.map(p => <span key={p.id} className="plus">+{p.n}</span>)}</div>
        <button className="gear" aria-label="Einstellungen" aria-current={view === 'settings' ? 'page' : undefined} onClick={() => go('settings')}><I.Gear /></button>
      </div>
    </div></header>
    <main id="main" className="wrap">{screen}</main>
    {upd && view !== 'run' && <div className="updbar" role="status" id="updbar"><span>Neue Version verfügbar</span><button className="btn sm" onClick={upd.apply}>Aktualisieren</button></div>}
    <div className={'toast' + (t ? ' on' : '')} role="status">{t && <><span>{t.text}</span>{t.act && <button className="tbtn" onClick={() => { toastSig.set(null); t.act!.fn(); }}>{t.act.label}</button>}</>}</div>
    {a && <div className="modal" onClick={e => { if (e.target === e.currentTarget) askSig.set(null); }}>
      <div className="card" role="dialog" aria-modal="true"><p>{a.text}</p>
        <div className="acts">{a.soft
          ? <><button className="btn" autoFocus onClick={() => askSig.set(null)}>{a.no}</button><button className="btn ghost" onClick={() => { askSig.set(null); a.fn(); }}>{a.yes}</button></>
          : <><button className={'btn' + (a.danger ? ' red' : '')} autoFocus={!a.danger} onClick={() => { askSig.set(null); a.fn(); }}>{a.yes}</button><button className="btn ghost" autoFocus={a.danger} onClick={() => askSig.set(null)}>{a.no}</button></>}</div>
      </div></div>}
    <nav className="tabs" aria-label="Hauptmenü">
      {TABS.map(([v, label, Ico]) => <button key={v} data-tab={v} aria-current={view === v ? 'page' : undefined} onClick={() => go(v)}><Ico />{label}</button>)}
    </nav>
  </>;
}
