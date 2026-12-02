import type { ReactNode } from 'react';
import { book, LANGN, loadSet, MODEDESC, MODES, storeSet, useData, type Dir, type LearnSet, type Mode } from '../state';
import { noVoice } from '../lib/speech';
import { startRun } from './Run';

export function Setup() {
  useData();
  const b = book();
  const s = loadSet(b);
  const upd = (p: Partial<LearnSet>) => storeSet(b.id, { ...s, ...p });
  const chip = (key: string, on: boolean, label: ReactNode, onClick: () => void, dis = false, cls = '') =>
    <button key={key} className={'chip' + (cls ? ' ' + cls : '')} aria-pressed={on} disabled={dis} onClick={onClick}>{label}</button>;
  return <>
    <h2>Lerneinheit einrichten</h2>
    <div className="grp"><h3>Kapitel</h3><div className="chips">{b.chapters.map(c => chip(c.id, s.ch.includes(c.id) && c.items.length > 0,
      <>{c.title}{!c.items.length && <small>noch leer</small>}</>,
      () => {
        const ch = s.ch.includes(c.id) ? s.ch.filter(x => x !== c.id) : [...s.ch, c.id];
        upd({ ch, all: b.chapters.every(x => !x.items.length || ch.includes(x.id)) });
      }, !c.items.length))}</div></div>
    <div className="grp"><h3>Zeit</h3><div className="chips">{[2, 5, 10, 15].map(m => chip('m' + m, s.min === m, m + ' Min.', () => upd({ min: m })))}{chip('m0', s.min === 0, <>20 Fragen<small>ohne Uhr</small></>, () => upd({ min: 0 }))}</div></div>
    <div className="grp"><h3>Lernart</h3><div className="chips">{(Object.keys(MODES) as Mode[]).map(m => {
      const nv = m === 'listen' && noVoice(b.lang);
      return chip(m, s.mode === m, <>{MODES[m]}<small>{nv ? 'keine Stimme gefunden' : MODEDESC[m]}</small></>, () => upd({ mode: m }), nv, 'mode');
    })}</div></div>
    <div className="grp"><h3>Richtung</h3><div className="chips">{([['fd', LANGN[b.lang] + ' → Deutsch'], ['df', 'Deutsch → ' + LANGN[b.lang]], ['mix', 'gemischt']] as [Dir, string][]).map(([v, l]) => chip(v, s.dir === v, l, () => upd({ dir: v })))}</div></div>
    <button className="btn big" onClick={() => startRun()}>Los geht's</button>
  </>;
}
