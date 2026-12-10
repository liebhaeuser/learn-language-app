import { useEffect, useRef, useState } from 'react';
import { book, GAME_PTS_PER_DAY, GAMES, SHOWN_GAMES, gameWords, lrsOn, store, unlocked, todayList, useData, type GameMeta, type SpeakLang } from '../state';
import { addGamePoints, gamePtsToday, isParent, nav, parentGate, setGuard, toast } from '../ui';
import { speak } from '../lib/speech';
import { SpeakBtn, startRun, startToday } from './Run';
import * as I from '../icons';
import type { GameApi, GameCtx, Summary, T3 } from '../games/kit';
import { fitsGame, gameItems, gameLabel, gameTr } from '../lib/gameText';

type GameId = GameMeta['id'];
let current: GameId = 'balloons';
export function playGame(id: GameId) { current = id; nav('game'); }

const RUNNERS: Record<GameId, () => Promise<(T: T3, el: HTMLElement, ctx: GameCtx) => GameApi>> = {
  balloons: () => import('../games/balloons').then(m => m.runBalloons),
  memory: () => import('../games/memory').then(m => m.runMemory),
  scramble: () => import('../games/scramble').then(m => m.runScramble),
  maze: () => import('../games/maze').then(m => m.runMaze),
  penalty: () => import('../games/penalty').then(m => m.runPenalty),
  arhunt: () => import('../games/arhunt').then(m => m.runArHunt)
};
const MIN_WORDS: Record<GameId, number> = { balloons: 4, memory: 4, scramble: 3, maze: 3, penalty: 3, arhunt: 4 };

export function Games() {
  const d = useData();
  return <>
    <h2>Spiele</h2>
    <p className="note" style={{ marginTop: -6 }}>Punkte gibt es für jede richtige Antwort beim Lernen. Freigeschaltete Spiele bleiben offen. Aus Spielen zählen höchstens {GAME_PTS_PER_DAY} Punkte pro Tag{gamePtsToday() >= GAME_PTS_PER_DAY ? ' – heute ist das Limit erreicht, du kannst trotzdem spielen' : ''}.</p>
    <div className="games">{SHOWN_GAMES.map(g => {
      const u = unlocked(g);
      return <div key={g.id} className={'game' + (u ? '' : ' locked')} onClick={u ? undefined : () => toast(lrsOn('noPercent') ? g.n + ' ist noch nicht frei – lern weiter!' : 'Noch ' + (g.need - d.points) + ' Punkte bis ' + g.n + ' – lern weiter!', 3000, { label: 'Lernen', fn: () => { const l = todayList(book()); if (l.due.length + l.fresh.length) startToday(); else startRun(); } })}>
        <div className="gart">{I.ART[g.id]}</div>
        <div><h3>{g.n}</h3><p>{g.d}</p>
          {u ? <button className="btn" onClick={() => playGame(g.id)}>Spielen</button>
            : <><div className="bar"><i style={{ width: Math.min(100, d.points / g.need * 100) + '%' }} /></div><small>{lrsOn('noPercent') ? 'Noch nicht frei – lern weiter' : 'ab ' + g.need + ' Punkten · noch ' + (g.need - d.points)}</small></>}
          {d.games[g.id] && <small style={{ display: 'block', marginTop: 6, color: 'var(--mut)' }}>Bestes Ergebnis: {d.games[g.id].best} Punkte</small>}
        </div>
      </div>;
    })}</div>
    <div className="acts" style={{ justifyContent: 'center', marginTop: 16 }}>
      {d.demo
        ? <button className="btn ghost" onClick={() => store.update(dd => { dd.demo = false; })}>Sperre wieder einschalten</button>
        : isParent() && SHOWN_GAMES.some(g => !unlocked(g)) && <button className="btn ghost" onClick={() => parentGate(() => store.update(dd => { dd.demo = true; }))}>Für Eltern: alle Spiele freischalten</button>}
    </div>
  </>;
}

export function GameScreen() {
  useData();
  const stage = useRef<HTMLDivElement>(null);
  const hud = useRef<HTMLDivElement>(null);
  const api = useRef<GameApi | null>(null);
  const [sum, setSum] = useState<Summary | null>(null);
  const [err, setErr] = useState('');
  const [run, setRun] = useState(0);
  const sumRef = useRef<Summary | null>(null);
  const b = book(), meta = GAMES.find(g => g.id === current)!;
  // short entries first (long phrases don't fit on balloons, cards or goal signs); display copies with shortened labels
  const fitBook = { ...b, chapters: b.chapters.map(c => ({ ...c, items: c.items.filter(i => fitsGame(gameLabel(i.term)) && fitsGame(gameTr(i.tr))) })) };
  const words = gameItems([...gameWords(fitBook), ...gameWords(b)], 8);

  useEffect(() => {
    if (!unlocked(meta)) { nav('games', false); return; }
    if (words.length < MIN_WORDS[current]) { setErr('Für dieses Spiel braucht das Buch mindestens ' + MIN_WORDS[current] + ' Wörter.'); return; }
    let alive = true;
    setSum(null); sumRef.current = null; setErr('');
    (async () => {
      const [T, runner] = await Promise.all([import('three'), RUNNERS[current]()]);
      if (!alive || !stage.current || !hud.current) return;
      api.current = runner(T, stage.current, {
        words, lang: b.lang, hud: hud.current,
        say: t => { void speak(t, b.lang as SpeakLang); },
        sayDe: t => { if (lrsOn('readAll')) void speak(t, 'de', { slow: true }); },
        ease: { calm: lrsOn('noPercent'), readAll: lrsOn('readAll'), noTimer: lrsOn('hideTimer'), easier: lrsOn('readable') },
        finish: s0 => {
          // game points count only up to a daily limit, so playing can't replace learning
          const before = gamePtsToday(), got = addGamePoints(s0.points);
          const s: Summary = got === s0.points && before < GAME_PTS_PER_DAY ? s0 : {
            ...s0, points: got,
            stats: s0.stats.map(([l, v]) => (l === 'Punkte' ? [l, '+' + got] : [l, v]) as [string, string | number]),
            text: (s0.text ? s0.text + ' ' : '') + 'Aus Spielen zählen höchstens ' + GAME_PTS_PER_DAY + ' Punkte pro Tag – für heute ist das Limit erreicht. Spielen darfst du trotzdem weiter, Punkte gibt es wieder morgen und beim Lernen.'
          };
          sumRef.current = s; setSum(s);
          store.update(dd => { const g = dd.games[current] || { best: 0, plays: 0 }; g.plays++; g.best = Math.max(g.best, s0.points); dd.games[current] = g; });
        }
      });
    })().catch(() => { if (alive) setErr(!document.createElement('canvas').getContext('webgl') ? 'Dieser Browser kann keine 3D-Grafik anzeigen.' : 'Das Spiel konnte nicht geladen werden. Beim ersten Mal braucht es Internet.'); });
    setGuard(to => { if (api.current && !sumRef.current) { api.current.end(); if (to) nav(to); return true; } return false; });
    return () => { alive = false; api.current?.dispose(); api.current = null; setGuard(null); };
  }, [run]);

  return <>
    <div className="runtop"><button className="btn ghost" onClick={() => { if (api.current && !sumRef.current) api.current.end(); else nav('games'); }}>Beenden</button><h2 style={{ margin: 0 }}>{meta.n}</h2></div>
    <div className="gstage" ref={stage} key={run}>
      <div className="hud" ref={hud} />
      {err && <div className="msg" role="alert">{err}{!err.includes('mindestens') && <div><button className="btn" style={{ marginTop: 12 }} onClick={() => setRun(r => r + 1)}>Nochmal versuchen</button></div>}</div>}
      {sum && <div className="over"><div className="card gsum">
        <h2>{sum.title}</h2>
        <div className="stats">{sum.stats.map(([l, v]) => <div key={l}><b>{v}</b><span>{l}</span></div>)}</div>
        {sum.text && <p>{sum.text}</p>}
        {sum.list && sum.list.length > 0 && <>
          <h3>{['balloons', 'penalty', 'arhunt'].includes(current) ? 'Verwechselt' : 'Wörter in diesem Spiel'}</h3>
          <ul className="wl">{sum.list.map((x, i) => <li key={i}><span className="t" lang={b.lang}>{x.a}</span><span className="tr">{x.b}</span>{x.say && <SpeakBtn t={x.say} l={b.lang} />}</li>)}</ul>
        </>}
        <div className="acts" style={{ justifyContent: 'center' }}><button className="btn" onClick={() => setRun(r => r + 1)}>Nochmal</button><button className="btn ghost" onClick={() => nav('games')}>Zu den Spielen</button></div>
      </div></div>}
    </div>
    <p className="ghint">{({
      balloons: 'Ein deutsches Wort steht oben – tippe den Ballon mit der passenden Vokabel. Pro Treffer gibt es 5 Punkte, wenn 70 % deiner Tipps richtig sind, sonst 2 Punkte (ab 50 %).',
      memory: 'Decke zwei Karten auf: Findest du Wort und Übersetzung, bleiben sie offen. Als Fehlversuch zählt nur, wenn du die passende Karte schon gesehen hattest.',
      scramble: 'Tippe die Buchstabenwürfel in der richtigen Reihenfolge an. Ein Tipp auf einen gesetzten Würfel legt ihn zurück. Mit „Anhören“ hörst du das Wort.',
      penalty: 'Oben steht ein deutsches Wort. Wisch den Ball nach oben ins Eck mit der passenden Vokabel oder tippe das Schild an. Pro Tor gibt es Punkte, ab 8 von 10 Toren einen Bonus.',
      arhunt: 'Dreh dich mit dem Handy im Kreis: Vor und hinter dir schweben Ballons und Sterne, am Boden liegen Geschenke, Kisten und Pilze. Tippe das Ding mit der passenden Vokabel. Findest du sie nicht, zeigt ein Pfeil die Richtung. Ohne Bewegungssensor: auf dem Bild ziehen.',
      maze: 'Kippe das Handy, um die Kugel zum Feld mit der richtigen Übersetzung zu rollen. Am Computer: Pfeiltasten oder ziehen. Zweimal tippen richtet neu aus; ohne Kippen kannst du auch das Schild antippen. Es gibt 5 Level.'
    } as Record<GameId, string>)[current]}</p>
  </>;
}
