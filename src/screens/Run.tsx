import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { addDays, BONUS_PER_DAY, book, dueTomorrow, FLASH_PTS_PER_DAY, INTERVAL, isNew, items, LANGN, LEARN_PTS_FULL, LEARN_PTS_MAX, TB_PER_DAY, loadSet, lrsOn, MAXLEVEL, MODES, moreNew, noteDay, noteGoal, noteNew, PTS, spaced, store, today, todayList, type Item, type Lang, type Mode, type SpeakLang, type SayAnswer } from '../state';
import { addPoints, ask, nav, setGuard, toast, type View } from '../ui';
import { GOAL, pick as pickText, praiseFor, verdict } from '../lib/praise';
import { check, checkLenient, deacc, markDiff, norm, plausible, rnd, shuffle, tokens, variants, type CheckResult } from '../lib/text';
import { getLastSaid, noVoice, speak } from '../lib/speech';
import { canAdd, gridOk, makeGrid } from '../lib/grid';
import { mixMode, mixNext, type MixRound } from '../lib/mix';
import * as I from '../icons';

type QMode = Exclude<Mode, 'mix'>;
interface Q { it: Item; neu?: boolean; /** mix: "new word" card shown before the first question (no answer, no points) */ intro?: boolean; /** Heute dran: quick typing test chosen with "Kannte ich schon" */ quick?: boolean; mode: QMode; ask: string; askL: SpeakLang; ans: string; ansL: SpeakLang; opts?: string[]; toks?: string[]; pool?: { t: string; i: number }[]; /** single letters as tiles (reading/writing help) */ letters?: boolean; /** letter grid side (tracing the word); pool then holds the n*n cells */ grid?: number }
interface RunState {
  bookId: string; lang: Lang; pool: Item[]; all: Item[]; mode: Mode; dir: 'fd' | 'df' | 'mix';
  total: number; end: number; review: boolean; queue: Item[]; qTotal: number;
  tf?: Record<string, number>;   // wrong typed answers per entry in this run (LRS: after two, tiles replace typing)
  n: number; ok: number; streak: number; best: number; pts: number; wrong: Item[];
  q: Q | null; answered: boolean; res: CheckResult | null; over: boolean; prev: Item | null;
  flipped: boolean; built: number[]; chosen: number | null;
  /** kind: 'due' = "Heute dran" session, 'spell' = spelling practice (no points, no level changes); limit = number of questions
      instead of a time box; paused = time the pause started */
  kind?: 'due' | 'spell'; limit?: number; paused?: number | null;
  /** per round: points from self-rated cards, streak bonuses given, checked (non-card) answers */
  flashPts?: number; bonusN?: number; cn?: number;
  /** mix: words introduced in this round, word to ask right after its intro card */
  mixR?: MixRound;
  /** Heute dran: next question is the quick test ("Kannte ich schon") */
  quick?: boolean;
  /** Heute dran: how often a missed word was put back into the queue */
  again?: Record<string, number>;
  /** Heute dran: id of the new word whose translation was already shown (so reloading doesn't turn "Kannte ich schon" into a free look) */
  shown?: string;
}
interface ResultState { limit?: boolean; n: number; ok: number; pts: number; best: number; wrong: Item[]; full: boolean; review: boolean; done: boolean; lang: Lang; kind?: 'due' | 'spell' }

let R: RunState | null = null;
let RES: ResultState | null = null;
let rv = 0;
const subs = new Set<() => void>();
const bump = () => { rv++; subs.forEach(f => f()); };
const useRun = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => rv);

/* ---------- Speichern, damit Neuladen die Einheit nicht beendet ---------- */
const RKEY = 'vokabel-run';
function saveRun() {
  if (!R) return;
  const q = R.q;
  try {
    localStorage.setItem(RKEY, JSON.stringify({
      bookId: R.bookId, pool: R.pool.map(i => i.id), mode: R.mode, dir: R.dir, total: R.total, end: R.end, review: R.review,
      queue: R.queue.map(i => i.id), qTotal: R.qTotal, n: R.n, ok: R.ok, streak: R.streak, best: R.best, pts: R.pts,
      wrong: R.wrong.map(i => i.id), answered: R.answered, over: R.over, kind: R.kind, limit: R.limit, left: R.paused ? R.end - R.paused : null, mixR: R.mixR, shown: R.shown, tf: R.tf, again: R.again, flashPts: R.flashPts, bonusN: R.bonusN, cn: R.cn, quick: R.quick,
      q: q ? { id: q.it.id, neu: q.neu, intro: q.intro, quick: q.quick, mode: q.mode, ask: q.ask, askL: q.askL, ans: q.ans, ansL: q.ansL, opts: q.opts, toks: q.toks, pool: q.pool, letters: q.letters, grid: q.grid } : null
    }));
  } catch { /* privat-Modus o. Ä. */ }
}
const clearRun = () => { try { localStorage.removeItem(RKEY); } catch { /* egal */ } };
export function resumeRun(): 'run' | 'result' | false {
  try { return resumeRun2(); } catch { clearRun(); R = null; return false; }   // a broken saved run must never block the app
}
function resumeRun2(): 'run' | 'result' | false {
  let d: any = null;
  try { d = JSON.parse(localStorage.getItem(RKEY) || 'null'); } catch { d = null; }
  if (!d || !d.pool) return false;
  const b = store.get().books.find(x => x.id === d.bookId);
  if (!b) { clearRun(); return false; }
  store.update(s => { s.bookId = b.id; });
  const byId = new Map(items(b).map(i => [i.id, i]));
  const get = (ids: string[]) => (ids || []).map(id => byId.get(id)).filter(Boolean) as Item[];
  const pool = get(d.pool);
  if (!pool.length) { clearRun(); return false; }
  R = { bookId: b.id, lang: b.lang, pool, all: items(b).filter(i => !i.optional), mode: d.mode, dir: d.dir, total: d.total, end: d.end, review: !!d.review,
    queue: get(d.queue), qTotal: d.qTotal || 0, n: d.n || 0, ok: d.ok || 0, streak: d.streak || 0, best: d.best || 0, pts: d.pts || 0, wrong: get(d.wrong),
    q: null, answered: false, res: null, over: false, prev: null, flipped: false, built: [], chosen: null, kind: d.kind, limit: d.limit, mixR: d.mixR, shown: d.shown, tf: d.tf, again: d.again, flashPts: d.flashPts, bonusN: d.bonusN, cn: d.cn, quick: d.quick };
  if (d.left != null) { R.paused = Date.now(); R.end = R.paused + d.left; }
  if (R.limit && R.n >= R.limit) R.over = true;
  // the last question was already answered when the app closed: show the result instead of asking again
  if (d.answered && (R.over || (R.review && !R.queue.length))) { finish(true); return 'result'; }
  const it = d.q && !d.answered && byId.get(d.q.id);
  if (it) {
    R.q = { ...d.q, it }; R.prev = it;
    // a grid saved by an older version may hide a diagonal path: build it again
    const g = R.q!.grid;
    if (g && R.q!.pool) {
      const path = R.q!.pool.map((p, k) => ({ i: p.i, k })).filter(x => x.i >= 0).sort((x, y) => x.i - y.i).map(x => x.k);
      if (path.some((k, i) => i > 0 && !canAdd(path.slice(0, i), k, g))) fillBuild(R.q!, true);
    }
  } else next(false);
  return 'run';
}

/* ---------- Start ---------- */
export function startRun(pool?: Item[], min?: number, mode?: Mode) {
  const b = book(), set = loadSet(b);
  const sel = b.chapters.filter(c => set.ch.includes(c.id));
  if (!pool && !sel.length) { toast('Bitte mindestens ein Kapitel wählen.'); nav('setup'); return; }
  let p = (pool || sel.flatMap(c => c.items)).filter(i => !i.optional);
  let m = mode || set.mode;
  if (m === 'listen' && noVoice(b.lang)) m = 'mix';
  if (!p.length) { ask('In ' + (sel.length === 1 ? 'diesem Kapitel' : 'den gewählten Kapiteln') + ' sind noch keine Vokabeln.', 'Vokabeln hinzufügen', () => nav('words')); return; }
  if (m === 'build') {
    if (!p.some(i => i.kind === 'sentence')) { toast('In diesen Kapiteln gibt es keine Sätze – wähle eine andere Lernart.', 4000); return; }
    p = p.filter(i => i.kind === 'sentence');
  }
  const mins = min ?? set.min, total = mins * 60000;   // 0 minutes = a fixed number of questions, no clock
  R = { bookId: b.id, lang: b.lang, pool: p, all: items(b).filter(i => !i.optional), mode: m, dir: set.dir, total, end: Date.now() + total, review: false, queue: [], qTotal: 0,
    n: 0, ok: 0, streak: 0, best: 0, pts: 0, wrong: [], q: null, answered: false, res: null, over: false, prev: null, flipped: false, built: [], chosen: null, limit: mins ? undefined : QUESTIONS };
  next(false); nav('run');
}
/** Fehler wiederholen: jeder Fehler zweimal, falsch beantwortete kommen erneut dran, ohne Uhr.
    once = every word only once (due words), kind = type of session. */
export function startReview(list: Item[], opt: { once?: boolean; kind?: 'due' | 'spell' } = {}) {
  const b = book(), set = loadSet(b);
  const queue = opt.once ? shuffle(list) : shuffle(list).concat(shuffle(list));
  if (!opt.once && queue.length > 2 && queue[list.length - 1] === queue[list.length]) queue.push(queue.splice(list.length, 1)[0]);
  R = { bookId: b.id, lang: b.lang, pool: list, all: items(b).filter(i => !i.optional), mode: opt.kind === 'spell' ? 'type' : set.mode, dir: opt.kind === 'spell' ? 'df' : set.dir, total: 0, end: 0, review: true, queue, qTotal: queue.length,
    n: 0, ok: 0, streak: 0, best: 0, pts: 0, wrong: [], q: null, answered: false, res: null, over: false, prev: null, flipped: false, built: [], chosen: null, kind: opt.kind };
  next(false); nav('run');
}
/** "Heute dran": words that are due for repetition plus a few new ones, every word once. */
/** A few more new words after "Heute dran" is finished. */
export function startMoreNew() {
  const list = moreNew(book());
  if (!list.length) { toast('Es gibt gerade keine neuen Wörter.'); return; }
  startReview(list, { once: true, kind: 'due' });
}
export function startToday() {
  const { due, fresh } = todayList(book());
  const list = [...due, ...fresh];
  if (!list.length) { toast('Für heute ist alles wiederholt.'); return; }
  startReview(list, { once: true, kind: 'due' });
}
/** Spelling practice: look at the word, listen, cover it, write it. No points, the meaning level stays. */
export function startSpell(list: Item[]) { startReview(list, { once: true, kind: 'spell' }); }
const QUESTIONS = 20;

function pick(pool: Item[], avoid: Item | null): Item {
  let tot = 0;
  const w = pool.map(i => { const x = (6 - (i.level || 0)) * (i === avoid && pool.length > 1 ? 0 : 1); tot += x; return x; });
  let r = Math.random() * tot;
  for (let k = 0; k < pool.length; k++) { r -= w[k]; if (r <= 0 && w[k] > 0) return pool[k]; }
  return pool.find(i => i !== avoid) || pool[0];
}

/** "Heute dran": multiple choice stops at level 3, so from level 2 on a word is asked in a way that can lead higher
    (typing or letter tiles). Listening comes in for variety: from level 2, with reading/writing help (LRS) already from
    level 1, because hearing the word helps there. Sentences use sentence building. */
function dueMode(it: Item, mode: Mode): Mode {
  const lv = it.level || 0, voice = !noVoice(R!.lang), r = Math.random();
  if (it.kind === 'sentence') return 'build';
  if (store.get().settings.lrs.on) {
    if (lv >= 3) return 'build';   // listening proves at most level 3
    if (lv === 2) return voice && r < 0.3 ? 'listen' : r < 0.65 ? 'build' : 'mc';
    return lv === 1 && voice && r < 0.3 ? 'listen' : 'mc';
  }
  if (lv >= 3) return 'type';   // listening proves at most level 3
  if (lv === 2) return voice && r < 0.3 ? 'listen' : r < 0.65 ? 'type' : 'mc';
  return mode === 'type' ? 'type' : 'mc';
}
/** Tiles for a sentence (words) or for a single word (letters, two extra letters from level 3 on). */
function fillBuild(q: Q, grid = false) {
  const it = q.it, ans = q.ans.trim();
  q.letters = it.kind === 'word' && !/\s/.test(ans) && ans.length >= 2 && ans.length <= 16;
  q.toks = q.letters ? [...ans] : tokens(q.ans, q.ansL);
  q.grid = undefined;
  if (grid && q.letters && gridOk(ans)) {   // letter grid: the solution is a path of neighbouring cells, the rest is filled with letters of other words
    const g = makeGrid(ans, [...R!.all.filter(x => x !== it).map(x => (q.ansL === 'de' ? x.tr : x.term)).join('')]);
    const on = new Map(g.path.map((k, i) => [k, i]));
    q.grid = g.n; q.pool = g.cells.map((t, k) => ({ t, i: on.get(k) ?? -1 }));
    return;
  }
  const p = q.toks.map((t, i) => ({ t, i }));
  if ((it.level || 0) >= 3) {
    if (q.letters) {
      const have = new Set(q.toks.map(t => t.toLowerCase()));
      const src = [...new Set([...R!.all.filter(x => x !== it).map(x => (q.ansL === 'de' ? x.tr : x.term)).join('')].filter(c => /\p{L}/u.test(c) && !have.has(c.toLowerCase())))];
      shuffle(src).slice(0, 2).forEach(c => p.push({ t: c, i: -1 }));
    } else {
      const extra = R!.all.filter(x => x.kind === 'sentence' && x !== it).flatMap(x => tokens(x.term, q.ansL)).filter(t => !q.toks!.includes(t));
      if (extra.length) p.push({ t: extra[rnd(extra.length)], i: -1 });
    }
  }
  let s = shuffle(p), k = 0;
  while (k++ < 6 && s.every((x, j) => x.i === j)) s = shuffle(p);
  q.pool = s;
}
/** "Leichter machen": the child swaps a typing question for letter tiles, no penalty. */
function easier() {
  if (!R || !R.q || R.answered) return;
  const q = R.q; q.mode = 'build'; fillBuild(q);
  Object.assign(R, { built: [] }); saveRun(); bump();
}
/** Switch the current letter question between tiles and the letter grid (no penalty). */
function setGrid(on: boolean) {
  if (!R || !R.q || R.answered) return;
  const q = R.q; q.mode = 'build'; fillBuild(q, on);
  Object.assign(R, { built: [] }); saveRun(); bump();
}
/** Traced cells spell the solution (case does not matter in the grid). */
const traced = (q: Q, built: number[]) => built.map(k => q.pool![k].t).join('').toLowerCase() === q.ans.trim().toLowerCase();
function next(render = true) {
  if (!R) return;
  if (R.over || (R.review && !R.queue.length && (R.q || R.n > 0))) { finish(true); return; }
  let it: Item, mode = R.mode as Mode, intro = false, quick = false;
  if (R.mode === 'mix' && !R.review) {
    // mix round: no self-rated cards; a never-practised word is introduced once, then asked (see lib/mix.ts)
    const r0 = R, s = mixNext(r0.mixR || { introduced: [] }, () => pick(r0.pool, r0.prev), id => r0.pool.find(i => i.id === id), { voice: !noVoice(r0.lang) });
    it = s.it; mode = s.mode; intro = s.intro; R.mixR = s.round;
  } else {
    it = R.review ? R.queue.shift()! : pick(R.pool, R.prev);
    if (mode === 'mix') mode = mixMode(it, { voice: !noVoice(R.lang) });
    if (R.kind === 'due' && isNew(it)) {
      // Heute dran: a new word gets the "Neues Wort" card first (no self-rating), then a multiple-choice / tile question
      const seen = R.mixR?.introduced || [];
      if (!seen.includes(it.id)) { intro = true; R.mixR = { introduced: [...seen, it.id] }; R.queue.unshift(it); }
      else { mode = store.get().settings.lrs.on && it.kind === 'word' ? 'build' : 'mc'; if (R.quick) { quick = true; R.quick = false; if (it.kind === 'word') mode = 'type'; } }
    }
  }
  R.prev = it;
  let dir = R.dir === 'mix' ? (Math.random() < 0.5 ? 'fd' : 'df') : R.dir;
  if (R.mode === 'mix' && mode === 'type' && it.kind === 'word' && R.kind !== 'spell' && store.get().settings.lrs.on && Math.random() < 0.6) mode = 'build';   // LRS: letter tiles are the default, typing the exception
  if (mode === 'listen' && noVoice(R.lang)) mode = it.kind === 'sentence' ? 'build' : 'mc';
  if (R.review && (mode === 'flash' || mode === 'listen')) mode = it.kind === 'sentence' ? 'build' : 'mc';
  if (R.kind === 'due' && !isNew(it)) mode = dueMode(it, mode);
  if (R.kind === 'spell') mode = 'type';
  if (R.kind !== 'spell') {
    if (it.kind === 'sentence' && mode === 'mc') mode = 'build';
    if (it.kind === 'word' && mode === 'build' && !store.get().settings.lrs.on) mode = 'mc';
  }
  if (R.kind !== 'spell' && mode === 'type' && it.kind === 'word' && store.get().settings.lrs.on && (R.tf?.[it.id] || 0) >= 2) mode = 'build';   // LRS: two wrong tries at typing, so offer letter tiles
  if (mode === 'listen') dir = 'fd';
  if (mode === 'build' || mode === 'type' && quick || R.kind === 'spell') dir = 'df';
  // Heute dran: typing always asks for the foreign word (production); about every third multiple-choice question of a known word does too
  else if (R.kind === 'due' && it.kind === 'word' && !intro && R.dir !== 'fd') { if (mode === 'type') dir = 'df'; else if (mode === 'mc' && !isNew(it) && !store.get().settings.lrs.on && Math.random() < 0.34) dir = 'df'; }
  const fwd = dir === 'fd', L = R.lang;
  const q: Q = intro ? { it, intro: true, mode: 'mc', ask: it.term, askL: L, ans: it.tr, ansL: 'de' }
    : { it, neu: R.kind === 'due' && isNew(it), quick: quick || undefined, mode: mode as QMode, ask: fwd ? it.term : it.tr, askL: fwd ? L : 'de', ans: fwd ? it.tr : it.term, ansL: fwd ? 'de' : L };
  if (!intro && (q.mode === 'mc' || q.mode === 'listen')) {
    const key = q.ansL === 'de' ? 'tr' : 'term';
    const others = shuffle([...new Set(R.all.filter(x => x.kind === it.kind && x !== it).map(x => x[key]))].filter(a => a !== q.ans)).slice(0, 3);
    q.opts = shuffle([q.ans, ...others]);
  }
  if (!intro && q.mode === 'build') fillBuild(q);
  spelling = false; articleHint = false;
  Object.assign(R, { q, answered: false, res: null, flipped: false, built: [], chosen: null });
  saveRun();
  if (render) bump();
}

const FORGIVE_DAYS = 7;
let spBefore: number | undefined, tfBefore: number | undefined, againBefore: number | undefined;
let levelBefore = 0, upBefore: string | undefined, dueBefore: string | undefined, fgBefore: string | undefined, bonus = false, overridden = false, praiseTxt = '';
/** Effective "read the solution" setting: the learner's choice, otherwise "always" (the word is heard
    once per question, see heardQ) with auto-read or LRS read-all on, else off. */
export function sayMode(): SayAnswer {
  const st = store.get().settings;
  return st.sayAnswer ?? (lrsOn('readAll') || st.auto ? 'always' : 'off');
}
/** The question in which the target word was already read aloud (so "always" doesn't repeat it). */
let heardQ: Q | null = null;
const noteHeard = (t: string) => { if (R && R.q && t === R.q.it.term) heardQ = R.q; };

/* LRS mode: the typed answer had the right meaning but a spelling slip / the wrong article */
let spelling = false, articleHint = false;
function submitTyped(typed: string) {
  if (!R || !R.q || R.answered) return;
  const q = R.q, it = q.it;
  if (R.kind === 'spell') { answer(check(typed, q.ans) === 'ok' ? 'ok' : 'no'); trackSpelling(it, false); return; }   // spelling practice: "almost" is a mistake
  if (!lrsOn('lenient')) { answer(check(typed, q.ans)); trackSpelling(it, false); return; }
  const key = q.ansL === 'de' ? 'tr' : 'term';
  const others = R.all.filter(x => x !== it).map(x => x[key]);
  const r = checkLenient(typed, q.ans, q.ansL, others);
  if (r === 'spelling') { spelling = true; answer(lrsOn('meaning') ? 'ok' : 'almost'); trackSpelling(it, true); }
  else if (r === 'article') { articleHint = true; answer('no'); }
  else { answer(r === 'ok' ? 'ok' : 'no'); trackSpelling(it, false); }
}
/** Spelling level (sp) separate from the meaning level: words known but misspelt come back for writing. */
function trackSpelling(it: Item, slip: boolean) {
  if (!R || (R.res === 'no' && R.kind !== 'spell')) return;
  store.update(() => { const sp = it.sp ?? 2; if (R && R.res === 'no') { it.sp = Math.max(0, sp - 1); return; } it.sp = slip ? Math.max(0, sp - 1) : Math.min(5, sp + 1); });
}
function answer(res: CheckResult) {
  if (!R || R.answered || !R.q) return;
  const q = R.q, it = q.it, ok = res !== 'no';
  spBefore = it.sp; tfBefore = R.tf?.[it.id]; againBefore = R.again?.[it.id];
  levelBefore = it.level || 0; dueBefore = it.due; upBefore = it.up; fgBefore = it.fg; bonus = false; overridden = false;
  if (isNew(it) && R.kind !== 'spell') noteNew(R.bookId);
  R.answered = true; R.res = res; R.n++;
  if (R.limit && R.n >= R.limit) R.over = true;
  if (R.kind === 'spell') {
    // spelling practice: only the spelling level changes (trackSpelling), no points, no level, no due date
    if (ok) R.ok++; else { if (!R.wrong.includes(it)) R.wrong.push(it); R.queue.push(it); R.qTotal++; }
    saveRun(); bump();
    void speak(it.term, R.lang, { slow: true });
    return;
  }
  if (ok) {
    noteDay();
    R.ok++;
    // Self-rated cards and "almost" answers don't build the streak; "almost" gives half the points.
    const counts = res === 'ok' && q.mode !== 'flash';
    if (counts) { R.streak++; R.best = Math.max(R.best, R.streak); }
    if (q.mode !== 'flash') R.cn = (R.cn || 0) + 1;
    // Level: at most one step per word and day, and only as high as the mode proves
    // (cards up to 2, multiple choice up to 3, typing/sentences/listening up to 5).
    const t = today(), hits = it.day === t ? (it.hits || 0) + 1 : 1;
    store.update(() => {
      // "almost" keeps the level (only a clean answer moves a word up)
      // a word that slipped within the last FORGIVE_DAYS days is not promoted again right away: it is asked again after a shorter interval
      const lapse = (it.level || 0) >= 3 && !!it.fg && addDays(it.fg, FORGIVE_DAYS) > t;
      const up = res === 'ok' && !lapse && it.up !== t && (it.level || 0) < MAXLEVEL[q.mode] && spaced(it, t);
      if (up) { it.level = (it.level || 0) + 1; it.up = t; }
      it.day = t; it.hits = hits;
      // spaced repetition: next date by the new level; a word answered again before it is due keeps its date unless it moved up
      if (res === 'almost') it.due = addDays(t, 1);
      else if (res === 'ok' && lapse && (!it.due || it.due <= t)) it.due = addDays(t, INTERVAL[Math.max(1, (it.level || 0) - 1)]);
      else if (!up && (it.level || 0) >= MAXLEVEL[q.mode] && (it.level || 0) < 5 && (!it.due || it.due <= t)) it.due = addDays(t, 1);   // this mode can't prove more: ask again soon with a better one
      else if (up || !it.due || it.due <= t) it.due = addDays(t, INTERVAL[Math.min(5, it.level || 0)]);
    });
    // quick test passed on a never-practised word: it counts as known and starts at level 2
    if (q.quick && res === 'ok' && levelBefore === 0) store.update(() => { it.level = 2; it.up = t; it.due = addDays(t, INTERVAL[2]); });
    // Points: half for "almost", for the same word from the 3rd time today and for mastered words;
    // self-rated cards at most 15 per round; streak bonus at most 3 times per round.
    const ld0 = store.get().learnDay, ld = ld0 && ld0.d === t ? { ...ld0 } : { d: t, n: 0, flash: 0, bonus: 0 };
    const base = q.mode === 'build' && q.letters ? 12 : PTS[q.mode];   // letter tiles for a single word help a lot: fewer points
    let p = res === 'ok' ? base : Math.ceil(base / 2);
    if (hits >= 3) p = Math.ceil(p / 2);
    if (levelBefore >= 5) p = Math.ceil(p / 2);
    if (ld.n >= LEARN_PTS_MAX) p = 0; else if (ld.n >= LEARN_PTS_FULL) p = Math.ceil(p / 2);
    // entries where word and translation are the same (also apart from accents, brackets, alternatives) or a single character give nothing
    if (trivial(it) || it.added === t) p = 0;   // also: entries the learner made today give no points (junk words)
    if (q.mode === 'flash') { p = Math.min(p, Math.max(0, 15 - (R.flashPts || 0)), Math.max(0, FLASH_PTS_PER_DAY - ld.flash)); R.flashPts = (R.flashPts || 0) + p; ld.flash += p; }
    if (p > 0 && counts && R.streak % 5 === 0 && (R.bonusN || 0) < 3 && ld.bonus < BONUS_PER_DAY) { p += 10; bonus = true; R.bonusN = (R.bonusN || 0) + 1; ld.bonus++; }
    ld.n += p;
    store.update(d => { d.learnDay = ld; });
    R.pts += p; addPoints(p);
    if (res === 'almost' && !R.wrong.includes(it)) R.wrong.push(it);
    if (noteGoal()) toast(pickText('goal', GOAL), 3500);
  } else {
    R.streak = 0;
    // a new word that is "not yet known" is no mistake; after a wrong answer the word can't be healed again today (up = today)
    if (q.mode === 'type') { R.tf = R.tf || {}; R.tf[it.id] = (R.tf[it.id] || 0) + 1; }
    // A single slip does not cost a level: from level 2 up, the first wrong answer is forgiven
    // (word is due tomorrow); a second one within FORGIVE_DAYS lowers the level as before.
    const t0 = today(), forgiven = !q.neu && (it.level || 0) >= 2 && !(it.fg && addDays(it.fg, FORGIVE_DAYS) > t0);
    store.update(() => {
      if (forgiven) it.fg = t0; else it.level = Math.max(0, (it.level || 0) - 1);
      if (!q.neu) it.miss = (it.miss || 0) + 1; it.due = addDays(t0, 1); it.up = t0;
    });
    if (!q.neu && !R.wrong.includes(it)) R.wrong.push(it);
    if (R.review) {
      if (R.kind === 'due') {
        // Heute dran: a missed word comes back after 3-5 other questions (at most twice), not only at the very end
        R.again = R.again || {}; const n = R.again[it.id] || 0;
        if (n < 2) { R.again[it.id] = n + 1; R.queue.splice(Math.min(R.queue.length, 3 + Math.floor(Math.random() * 3)), 0, it); R.qTotal++; }
      } else {
        // Fehler wiederholen: every missed word comes back at most twice, so the round always ends
        R.again = R.again || {}; const n = R.again[it.id] || 0;
        if (n < 2) { R.again[it.id] = n + 1; R.queue.push(it); R.qTotal++; }
      }
    }
  }
  praiseTxt = praiseFor({ res, lrs: store.get().settings.lrs.on, streak: ok && res === 'ok' && q.mode !== 'flash' ? R.streak : 0, miss: it.miss || 0, level: levelBefore });
  saveRun(); bump();
  // Read the solution aloud: always / only after a mistake (also "almost") / never.
  // "Always" skips a word already heard in this question (listening, auto-read prompt), except in LRS read-all mode.
  const readAll = lrsOn('readAll'), mode = sayMode();
  const say = mode === 'always' ? readAll || heardQ !== q : mode === 'wrong' ? res !== 'ok' : false;
  const spoken = say ? speak(it.term, R.lang, { slow: readAll }) : Promise.resolve();
  if (ok && !R.over && !store.get().settings.lrs.on) {
    const min = new Promise(r => setTimeout(r, q.mode === 'build' ? 1200 : 900));
    Promise.all([spoken, min]).then(() => setTimeout(() => { if (R && R.answered && R.q === q && !R.over) next(); }, 250));
  }
}

/** "a = a", "cafe = café", "dogg = dogg (x)", or a one-letter side: copying such an entry proves nothing. */
const trivial = (it: Item) => {
  const x = deacc(norm(it.term)), y = deacc(norm(it.tr));
  return x === y || x.replace(/\s/g, '').length < 2 || y.replace(/\s/g, '').length < 2
    || variants(it.tr).some(v => deacc(v) === x) || variants(it.term).some(v => deacc(v) === y);
};

/** Typed answer was marked wrong but the learner knows it is right (synonym, other spelling).
    Undoes the penalty and the mistake, but gives no points (otherwise "x" + override farms points). */
function override() {
  if (!R || !R.answered || R.res !== 'no' || !R.q || overridden || R.kind === 'spell') return;
  const it = R.q.it;
  overridden = true; R.ok++;
  store.update(() => { it.level = levelBefore; it.due = dueBefore; it.up = upBefore; it.fg = fgBefore; it.miss = Math.max(0, (it.miss || 0) - 1); it.sp = spBefore; });
  if (R.tf) R.tf[it.id] = tfBefore || 0;
  if (R.again) R.again[it.id] = againBefore || 0;
  R.wrong = R.wrong.filter(x => x !== it);
  if (R.review) { const k = R.queue.lastIndexOf(it); if (k >= 0) { R.queue.splice(k, 1); R.qTotal--; } }
  saveRun(); bump();
}

function finish(full: boolean) {
  if (!R) return;
  clearRun();
  const rv2 = R.review;
  // Time-box bonus only for actually working through it (at least 3 answers per minute)
  const mins = Math.round(R.total / 60000);
  const checked = R.cn || 0;   // self-rated cards don't count for the bonus
  const need = R.limit ? Math.ceil(R.limit * 0.75) : lrsOn('hideTimer') ? Math.max(4, mins * 2) : Math.max(3, mins * 3);
  const t = today(), ld0 = store.get().learnDay, ld = ld0 && ld0.d === t ? { ...ld0 } : { d: t, n: 0, flash: 0, bonus: 0 };
  const earned = full && !rv2 && checked >= need && (ld.tb || 0) < TB_PER_DAY && ld.n < LEARN_PTS_MAX;   // at most two bonuses a day
  if (earned) { ld.tb = (ld.tb || 0) + 1; ld.n += 20; store.update(d => { d.learnDay = ld; }); R.pts += 20; addPoints(20); }
  RES = { n: R.n, ok: R.ok, pts: R.pts, best: R.best, wrong: R.wrong.slice(), full: earned, review: rv2, done: full, lang: R.lang, kind: R.kind, limit: !!R.limit };
  R = null; bump();
  nav('result', false);
}
function choose(i: number) { if (!R || !R.q || R.answered) return; R.chosen = i; answer(R.q.opts![i] === R.q.ans ? 'ok' : 'no'); }
function flip() { if (!R || !R.q) return; R.flipped = true; bump(); if (store.get().settings.auto && R.q.ansL !== 'de') { void speak(R.q.ans, R.q.ansL); noteHeard(R.q.ans); } }
/** `to`: the screen the child clicked (e.g. settings). Then it is opened after ending (no result page in between). */
const confirmQuit = (to?: View) => to
  ? ask('Lerneinheit beenden? Deine Punkte bleiben erhalten.', 'Beenden', () => { finish(false); nav(to); }, 'Weiterlernen')
  : ask('Lerneinheit beenden? Du siehst danach dein Ergebnis.', 'Beenden', () => finish(false), 'Weiterlernen');

/* ---------- Bausteine ---------- */
const hintOf = (q: Q, typed: string) => (typed.trim() ? markDiff(typed, q.ans)?.hint : undefined);
export function SpeakBtn({ t, l, label = 'Vorlesen' }: { t: string; l: SpeakLang; label?: string }) {
  return <button className="ico" aria-label={label} onClick={() => { noteHeard(t); void speak(t, l, { slow: getLastSaid() === t }); }}><I.Spk /></button>;
}
const fmt = (ms: number) => { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

/* Pause: the clock stops (time box moves on by the length of the pause). */
function pause() { if (R && !R.paused && !R.review && !R.limit) { R.paused = Date.now(); saveRun(); bump(); } }
function resume() { if (R && R.paused) { R.end += Date.now() - R.paused; R.paused = null; saveRun(); bump(); } }

/* Long press on an answer or building block reads it aloud (reading help, so the child can listen before choosing). */
let lpT: ReturnType<typeof setTimeout> | undefined, lpFired = false;
const lpStop = () => clearTimeout(lpT);
const lp = (t: string, l: SpeakLang) => !lrsOn('readAll') ? {} : {
  onPointerDown: () => { lpFired = false; clearTimeout(lpT); lpT = setTimeout(() => { lpFired = true; noteHeard(t); void speak(t, l); }, 550); },
  onPointerUp: lpStop, onPointerLeave: lpStop, onPointerCancel: lpStop, onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault()
};
/** false when the click that follows a long press should be ignored */
const tapped = () => { if (lpFired) { lpFired = false; return false; } return true; };

/** Short task instruction, read aloud on request in the reading-help mode. */
const instruction = (q: Q, lang: Lang) => q.mode === 'listen' ? 'Was bedeutet das?' : q.mode === 'mc' ? 'Wähle die richtige Antwort.' : q.mode === 'flash' ? 'Dreh die Karte um und sag, ob du es gewusst hast.'
  : q.mode === 'build' ? (q.grid ? 'Fahre das Wort im Gitter nach: tippe die Buchstaben der Reihe nach an.' : q.letters ? 'Baue das Wort aus den Buchstaben auf.' : 'Baue den Satz auf ' + LANGN[lang] + '.') : q.it.kind === 'sentence' ? 'Schreibe den Satz auf ' + LANGN[lang] + '.' : 'Schreibe das Wort auf ' + LANGN[q.ansL === 'de' ? 'de' : lang] + '.';

/** Solution with the differing letters marked (not red: a hint, not a punishment). */
/** Letter grid: drag (or tap one cell after the other) through neighbouring letters to trace the solution. */
function GridBoard({ q, r }: { q: Q; r: RunState }) {
  const n = q.grid!, ref = useRef<HTMLDivElement>(null), drag = useRef(false), back = useRef(false);
  const sol = r.answered && r.res === 'no' ? q.pool!.map((p, k) => ({ i: p.i, k })).filter(x => x.i >= 0).sort((a, b) => a.i - b.i).map(x => x.k) : null;   // wrong: show the hidden path
  const cellAt = (x: number, y: number) => { const el = document.elementFromPoint(x, y) as HTMLElement | null; const b = el && el.closest('[data-k]') as HTMLElement | null; return b && ref.current?.contains(b) ? Number(b.dataset.k) : -1; };
  const touch = (k: number, fromDrag: boolean) => {
    if (r.answered || k < 0) return;
    const t = r.built, last = t[t.length - 1];
    if (k === last) { if (!fromDrag) back.current = true; return; }                          // tap the last cell again (on release): take it back
    if (t.length > 1 && k === t[t.length - 2]) { t.pop(); bump(); return; }          // moving back along the path: take the last cell back
    if (canAdd(t, k, n)) { back.current = false; t.push(k); bump(); }
  };
  const pt = (k: number) => ({ x: (k % n) + .5, y: Math.floor(k / n) + .5 });
  return <>
    <div className="built trace" id="built" aria-live="polite">{r.built.map((k, j) => <span key={j} className="tok l" lang={q.ansL}>{q.pool![k].t}</span>)}</div>
    <div className="gridwrap">
      <div ref={ref} className="lgrid" id="lgrid" role="group" aria-label="Buchstaben-Gitter: tippe die Buchstaben der Reihe nach an, nur waagrecht oder senkrecht" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}
        onPointerDown={e => { const k = cellAt(e.clientX, e.clientY); if (k >= 0) { drag.current = true; (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); touch(k, false); } }}
        onPointerMove={e => { if (drag.current) touch(cellAt(e.clientX, e.clientY), true); }}
        onPointerUp={() => { drag.current = false; if (back.current) { back.current = false; r.built.pop(); bump(); } }} onPointerCancel={() => { drag.current = false; back.current = false; }}>
        {q.pool!.map((p, k) => <button key={k} type="button" data-k={k} className={'gc' + (r.built.includes(k) ? ' on' : '') + (r.built[r.built.length - 1] === k ? ' cur' : '') + (sol && sol.includes(k) ? ' sol' : '')} disabled={r.answered}
          lang={q.ansL} aria-pressed={r.built.includes(k)} onClick={e => { if (e.detail !== 0) return; touch(k, false); if (back.current) { back.current = false; r.built.pop(); bump(); } }}>{p.t}</button>)}
        {((sol || r.built).length > 1) && <svg className="gline" viewBox={`0 0 ${n} ${n}`} aria-hidden="true"><polyline points={(sol || r.built).map(k => { const c = pt(k); return c.x + ',' + c.y; }).join(' ')} /></svg>}
      </div>
    </div>
    <div className="acts"><button type="button" className="btn ghost sm" id="gridclr" disabled={r.answered || !r.built.length} onClick={() => { r.built.length = 0; bump(); }}>Neu ansetzen</button>
      <button type="button" className="btn ghost sm" id="gridtog" disabled={r.answered} onClick={() => setGrid(false)}>Mit Kacheln bauen</button>
      <button className="btn" id="bc" disabled={r.answered || r.built.length < 1} onClick={() => answer(traced(q, r.built) ? 'ok' : 'no')}>Prüfen</button></div>
  </>;
}
function Marked({ ans, typed }: { ans: string; typed: string }) {
  const m = typed.trim() ? markDiff(typed, ans) : null;
  if (!m) return <>{ans}</>;
  return <>{m.segs.map((g, i) => g.bad ? <mark key={i} className="diff">{g.t}</mark> : g.t)}</>;
}

/** Mix: a never-practised word is shown once before it is asked. Not a question: no rating, no points,
    no level, streak or due change, not counted in the result. The child always moves on with "Weiter"
    (focused, so Enter/Space work); if the time box ran out meanwhile, the button leads to the result. */
function IntroCard({ q, lang, last }: { q: Q; lang: Lang; last: boolean }) {
  const btn = useRef<HTMLButtonElement>(null);
  // Heute dran: the translation stays hidden first, so "Kannte ich schon" is a real pre-test (the answer is not on the screen)
  const pre = R?.kind === 'due' && q.it.kind === 'word' && !last && !store.get().settings.lrs.on;
  const [shown, setShown] = useState(!pre || R?.shown === q.it.id);
  useEffect(() => { setShown(!pre || R?.shown === q.it.id); }, [q, pre]);
  useEffect(() => {
    btn.current?.focus();
    void speak(q.it.term, lang, { queue: true }); noteHeard(q.it.term);
  }, [q]);
  useEffect(() => { if (shown) btn.current?.focus(); }, [shown]);
  return <section className="card qcard intro" id="q" role="group" aria-labelledby="introh">
    <div className="mode" id="introh">Neues Wort</div>
    <div className="ask" lang={lang}><span>{q.it.term}</span><SpeakBtn t={q.it.term} l={lang} /></div>
    {shown
      ? <div className="back"><span lang="de">{q.it.tr}</span>{q.it.ex && <small className="ex" lang={lang}>{q.it.ex}</small>}</div>
      : <p className="note" style={{ textAlign: 'center' }}>Kennst du das Wort schon?</p>}
    <div className="acts">{!shown
      ? <><button ref={btn} className="btn big" id="introShow" onClick={() => { if (R) { R.shown = q.it.id; saveRun(); } setShown(true); }}>Übersetzung zeigen</button>
        <button className="btn ghost" id="introQuick" onClick={() => { if (R) R.quick = true; next(); }}>Kannte ich schon</button></>
      : <button ref={btn} className="btn big" id="introNext" onClick={() => next()}
        aria-label={last ? 'Zum Ergebnis' : pre ? q.it.term + ' heißt ' + q.it.tr + '. Weiter, gleich wird das Wort abgefragt' : 'Weiter – gleich wird das Wort ' + q.it.term + ' abgefragt'}>{last ? 'Ergebnis' : 'Weiter'}</button>}</div>
  </section>;
}

export function Run() {
  useRun();
  const [, setNow] = useState(0);
  const [typed, setTyped] = useState('');
  const [showWord, setShowWord] = useState(false);
  const [moreAcc, setMoreAcc] = useState(false);
  const tiRef = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const nxRef = useRef<HTMLButtonElement>(null);

  useEffect(() => { if (!R) nav('home', false); }, []);
  useEffect(() => { setGuard(to => { if (R) { confirmQuit(to); return true; } return false; }); return () => setGuard(null); }, []);
  useEffect(() => {
    const t = setInterval(() => {
      if (!R) return;
      if (!R.review && !R.limit && !R.paused && Date.now() >= R.end && !R.over) { R.over = true; bump(); }
      setNow(Date.now());
    }, 250);
    return () => clearInterval(t);
  }, []);
  const q = R?.q;
  // Frage vorlesen, sobald sie erscheint
  useEffect(() => {
    if (!R || !q) return;
    setTyped(''); setShowWord(false);
    if (q.intro) return;   // the "new word" card reads the word itself
    if (R.kind === 'spell') void speak(q.ans, q.ansL, { queue: true });
    else if (q.mode === 'listen') { void speak(q.it.term, R.lang, { queue: true }); noteHeard(q.it.term); }
    else if (store.get().settings.auto && q.askL !== 'de') { void speak(q.ask, q.askL, { queue: true }); noteHeard(q.ask); }
    if (q.mode === 'type' && R.kind !== 'spell') setTimeout(() => tiRef.current?.focus(), 50);
  }, [q]);
  const covered = R?.kind === 'spell' && R.flipped;
  useEffect(() => { if (covered) setTimeout(() => tiRef.current?.focus(), 50); }, [covered]);
  useEffect(() => { if (R?.answered) nxRef.current?.focus(); }, [R?.answered]);
  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      if (!R || !R.q || (e.target as HTMLElement).tagName === 'INPUT') return;
      const n = +e.key;
      if (R.q.opts && n >= 1 && n <= R.q.opts.length && !R.answered) choose(n - 1);
      else if (e.key === ' ' && R.q.mode === 'flash' && !R.flipped) { e.preventDefault(); flip(); }
    };
    document.addEventListener('keydown', kd);
    return () => document.removeEventListener('keydown', kd);
  }, []);

  if (!R || !q) return null;
  const r = R;
  const left = Math.max(0, r.end - (r.paused || Date.now()));
  const rest = r.queue.length + (r.answered ? 0 : 1);
  const barW = r.review ? (rest / Math.max(1, r.qTotal)) * 100 : r.limit ? (r.n / r.limit) * 100 : (left / r.total) * 100;
  const ok = r.res !== null && r.res !== 'no';
  const fNo = q.mode === 'flash' && r.res === 'no';
  const isLast = r.over || (r.review && !r.queue.length);

  return <>
    <div className="runtop">
      <button className="btn ghost" onClick={() => (r.n > 0 ? confirmQuit() : finish(false))}>Beenden</button>
      {r.review || r.limit || !lrsOn('hideTimer') ? <>
        <div className={'tbar' + (!r.review && !r.limit && left < 60000 ? ' late' : '')}><i style={{ width: barW + '%' }} /></div>
        <span id="tleft">{r.review ? rest + ' übrig' : r.limit ? Math.min(r.n + (r.answered ? 0 : 1), r.limit) + ' von ' + r.limit : r.over ? 'Zeit um' : fmt(left)}</span>
      </> : <span className="tbar-off" />}
      {!r.review && !r.limit && <button className="btn ghost sm" id="pause" onClick={pause}>Pause</button>}
    </div>
    {r.paused ? <section className="card pausec" id="pausecard"><h2>Pause</h2><p className="note">Die Uhr steht. Weiter, wenn du bereit bist.</p><button className="btn big" onClick={resume}>Weiter</button></section> : <>
    {!lrsOn('noPercent') && <div className="meta"><span>{r.streak >= 3 ? r.streak + ' richtig in Folge' : ''}</span><span>Diese Runde: +<b id="rpts">{r.pts}</b></span></div>}
    {q.intro ? <IntroCard q={q} lang={r.lang} last={r.over} /> : <section className="card qcard" id="q" data-neu={q.neu ? '1' : undefined}>
      <div className="mode">{r.kind === 'spell' ? 'Schreibweise üben' : q.letters ? 'Buchstaben' : MODES[q.mode]}{q.mode === 'build' ? (q.grid ? ' · fahre das Wort im Gitter nach' : q.letters ? ' · bau das Wort aus Buchstaben auf' : ' · bau den Satz auf ' + LANGN[r.lang]) : ''}
        {lrsOn('readAll') && <SpeakBtn t={instruction(q, r.lang)} l="de" label="Aufgabe vorlesen" />}</div>
      {r.kind === 'spell' && !r.flipped && <div className="look">
        <div className="ask" lang={q.ansL}><span>{q.ans}</span><SpeakBtn t={q.ans} l={q.ansL} /></div>
        <p className="note">Schau dir das Wort genau an und sprich es mit. „{q.ask}“</p>
        <button className="btn big" id="cover" onClick={() => { r.flipped = true; bump(); }}>Abdecken und schreiben</button>
      </div>}
      {r.kind === 'spell' ? (r.flipped && <div className="ask" lang={q.askL}><span>{q.ask}</span></div>) : q.mode === 'listen'
        ? <><div className="ask"><button className="ico big" onClick={() => { noteHeard(q.it.term); void speak(q.it.term, r.lang, { slow: getLastSaid() === q.it.term }); }}><I.Spk /><span>Nochmal anhören</span></button></div>
          <div className="mode">Was bedeutet das?</div>
          {showWord ? <div className="ask small" lang={r.lang}><span>{q.it.term}</span></div> : <button className="btn ghost sm noaudio" onClick={() => setShowWord(true)}>Kein Ton? Wort zeigen</button>}</>
        : <div className="ask" lang={q.askL}><span>{q.ask}</span>{(q.askL !== 'de' || lrsOn('readAll')) && <SpeakBtn t={q.ask} l={q.askL} />}</div>}

      {q.mode === 'flash' && <>
        {r.flipped && <div className="back"><span lang={q.ansL}>{q.ans}</span>{q.it.ex && <small className="ex" lang={r.lang}>{q.it.ex}</small>}</div>}
        {!r.answered && <div className="acts">{!r.flipped
          ? <button className="btn" onClick={flip}>Umdrehen</button>
          : <><button className="btn" onClick={() => answer('ok')}>{q.neu ? 'Kannte ich schon' : 'Gewusst'}</button><button className="btn ghost" onClick={() => answer('no')}>{q.neu ? 'Noch nicht' : 'Nicht gewusst'}</button></>}</div>}
      </>}

      {q.opts && <div className="opts">{q.opts.map((o, i) => {
        const cls = r.answered ? (o === q.ans ? ' right' : i === r.chosen ? ' wrong' : '') : '';
        return <button key={i} className={'opt' + cls} lang={q.ansL} disabled={r.answered} {...lp(o, q.ansL)} onClick={() => { if (tapped()) choose(i); }}>{o}</button>;
      })}</div>}
      {(q.opts || q.mode === 'build') && !r.answered && lrsOn('readAll') && <p className="note small lphint">Tipp: Lange auf eine Antwort drücken, dann wird sie vorgelesen.</p>}

      {q.mode === 'type' && (r.kind !== 'spell' || r.flipped) && <>
        <form className="tf" onSubmit={e => { e.preventDefault(); if (typed.trim()) submitTyped(typed); }}>
          {q.it.kind === 'sentence'
            ? <textarea ref={tiRef} id="ti" rows={3} value={typed} onChange={e => setTyped(e.target.value)} disabled={r.answered} autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="Satz schreiben" lang={q.ansL} aria-label="Antwort"
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (typed.trim()) submitTyped(typed); } }} />
            : <input ref={tiRef} id="ti" value={typed} onChange={e => setTyped(e.target.value)} disabled={r.answered} autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="Übersetzung" lang={q.ansL} aria-label="Antwort" />}
          <button className="btn" disabled={r.answered}>Prüfen</button>
        </form>
        {store.get().settings.lrs.on && r.kind !== 'spell' && !q.neu && !r.answered && <button type="button" className="btn ghost sm" id="easier" onClick={easier}>Leichter machen (Buchstaben)</button>}
        {r.kind !== 'spell' && !q.neu && !r.answered && q.it.kind === 'word' && gridOk(q.ans.trim()) && <button type="button" className="btn ghost sm" id="gridgo" onClick={() => setGrid(true)}>Im Buchstaben-Gitter nachfahren</button>}
        {q.ansL === 'fr' && <div className="acc">{[...(lrsOn('readable') && !moreAcc ? 'éèàç' : 'éèêàâçôîûùœ')].map(c => <button key={c} type="button" disabled={r.answered} onClick={() => {
          const el = tiRef.current; if (!el) return;
          const s = el.selectionStart ?? typed.length, e2 = el.selectionEnd ?? s;
          setTyped(typed.slice(0, s) + c + typed.slice(e2));
          setTimeout(() => { el.focus(); el.setSelectionRange(s + 1, s + 1); }, 0);
        }}>{c}</button>)}{lrsOn('readable') && !moreAcc && <button type="button" className="more" disabled={r.answered} onClick={() => setMoreAcc(true)}>mehr</button>}</div>}
      </>}

      {q.mode === 'build' && q.pool && q.grid && <GridBoard q={q} r={r} />}
      {q.mode === 'build' && q.pool && !q.grid && <>
        <div className="built" id="built">{r.built.map((k, j) =>
          <button key={j} className={'tok' + (q.letters ? ' l' : '')} disabled={r.answered} lang={q.ansL} {...lp(q.pool![k].t, q.ansL)} onClick={() => { if (tapped()) { r.built.splice(j, 1); bump(); } }}>{q.pool![k].t}</button>)}</div>
        <div className="pool" id="pool">{q.pool.map((p, k) =>
          <button key={k} className={'tok' + (q.letters ? ' l' : '') + (r.built.includes(k) ? ' used' : '')} disabled={r.answered} tabIndex={r.built.includes(k) ? -1 : 0}
            lang={q.ansL} {...lp(p.t, q.ansL)} onClick={() => { if (tapped() && !r.built.includes(k)) { r.built.push(k); bump(); } }}>{p.t}</button>)}</div>
        {q.letters && !r.answered && gridOk(q.ans.trim()) && <button type="button" className="btn ghost sm" id="gridtog" onClick={() => setGrid(true)}>Als Gitter nachfahren</button>}
        <div className="acts"><button className="btn" id="bc" disabled={r.answered || r.built.length < q.toks!.length}
          onClick={() => answer(r.built.map(k => q.pool![k].t).join(q.letters ? '' : ' ') === q.toks!.join(q.letters ? '' : ' ') ? 'ok' : 'no')}>Prüfen</button></div>
      </>}

      <div id="fb" aria-live="polite">{r.answered && <div className={'fb ' + (ok ? 'ok' : 'no')}>
        {spelling ? <><b>Wort richtig. So schreibt man es:</b><span className="spellans"><strong lang={q.ansL}><Marked ans={q.ans} typed={typed} /></strong>{lrsOn('readAll') && <SpeakBtn t={q.ans} l={q.ansL} />}</span>{hintOf(q, typed) && <small className="memo"><b>Merkhilfe:</b> {hintOf(q, typed)}</small>}</>
          : <>
        <b>{articleHint ? 'Das Wort stimmt – nur der Artikel nicht.' : fNo ? 'Kein Problem – kommt bald nochmal.' : praiseTxt}</b>
        {q.mode === 'type' && typed.trim() && (!ok || r.res === 'almost') && !store.get().settings.lrs.on && <span>Deine Antwort: <em lang={q.ansL}>{typed.trim()}</em></span>}
        {((!ok && !fNo) || r.res === 'almost') && <span>Richtig ist: <strong lang={q.ansL}>{q.mode === 'type' ? <Marked ans={q.ans} typed={typed} /> : q.ans}</strong>{lrsOn('readAll') && <SpeakBtn t={q.ans} l={q.ansL} />}</span>}
        {q.mode === 'type' && (!ok || r.res === 'almost') && hintOf(q, typed) && <small className="memo"><b>Merkhilfe:</b> {hintOf(q, typed)}</small>}
          </>}
        {q.mode === 'type' && !ok && !store.get().settings.lrs.on && (overridden || plausible(typed, q.ans)) && (overridden ? <span className="ovrd">Zählt nicht als Fehler (ohne Punkte).</span>
          : <button className="btn ghost sm" id="ovr" onClick={override}>Ich hatte recht</button>)}
        {ok && bonus && !lrsOn('noPercent') && <span className="streak">+10 Serienbonus</span>}
        <button ref={nxRef} className="btn" id="nx" onClick={() => (isLast ? finish(true) : next())}>{isLast ? 'Ergebnis' : 'Weiter'}</button>
      </div>}</div>
    </section>}</>}
  </>;
}

export function Result() {
  useRun();
  useEffect(() => { if (!RES) nav('home', false); }, []);
  if (!RES) return null;
  const r = RES, pct = r.n ? Math.round(r.ok / r.n * 100) : 0, tmr = dueTomorrow(book());
  return <section className="card">
    <h2>{r.kind === 'spell' ? 'Schreibweise geübt!' : r.kind === 'due' ? (r.done ? 'Heute dran – geschafft!' : 'Heute dran – beendet') : r.review ? (r.done ? 'Wiederholung geschafft!' : 'Wiederholung beendet') : r.done ? (r.limit ? 'Geschafft – gut gemacht!' : pct >= 60 ? 'Zeit um – gut gemacht!' : lrsOn('hideTimer') ? 'Geschafft – gut gemacht!' : 'Zeit um!') : 'Einheit beendet'}</h2>
    {r.kind === 'spell' ? <div className="stats"><div><b>{Math.max(0, r.n - r.wrong.length)}</b><span>richtig geschrieben</span></div><div><b>{r.wrong.length}</b><span>üben wir nochmal</span></div></div>
      : lrsOn('noPercent')
      ? <div className="stats"><div><b>{Math.max(0, r.n - r.wrong.length)}</b><span>gewusst</span></div><div><b>{r.wrong.length}</b><span>üben wir noch</span></div><div><b>+{r.pts}</b><span>Punkte</span></div></div>
      : <div className="stats"><div><b>{r.n}</b><span>Fragen</span></div><div><b>{pct}%</b><span>richtig</span></div><div><b>+{r.pts}</b><span>Punkte</span></div></div>}
    {r.full && <p className="bonus">inklusive 20 Bonuspunkte {lrsOn('hideTimer') ? 'fürs Dranbleiben' : 'für die ganze Timebox'}</p>}
    {r.kind === 'due' && r.done && tmr > 0 && <p className="note">Morgen warten ca. {tmr} {tmr === 1 ? 'Wort' : 'Wörter'} auf dich{lrsOn('noPercent') ? '.' : ', das dauert etwa ' + Math.max(2, Math.ceil(tmr * 0.4)) + ' Min.'}</p>}
    {r.best >= 5 && !lrsOn('noPercent') && <p>Beste Serie: {r.best} richtig hintereinander</p>}
    {r.n > 0 && r.kind !== 'spell' && <p className="verdict">{verdict(pct, r.wrong.length, lrsOn('noPercent'))}</p>}
    {r.wrong.length ? <>
      <div className="acts"><button className="btn" onClick={() => startReview(r.wrong)}>{r.wrong.length === 1 ? '1 Fehler' : r.wrong.length + ' Fehler'} wiederholen</button><button className="btn ghost" onClick={() => nav('home')}>Zur Übersicht</button></div>
      <h3>Nochmal üben</h3>
      <ul className="wl">{r.wrong.map(i => <li key={i.id}><span className={'k ' + i.kind}>{i.kind === 'sentence' ? 'Satz' : 'Wort'}</span><span className="t" lang={r.lang}>{i.term}</span><span className="tr">{i.tr}</span><SpeakBtn t={i.term} l={r.lang} /><span /></li>)}</ul>
    </> : <>
      {!r.n && <p>Diesmal wurde keine Frage beantwortet.</p>}
      <div className="acts"><button className="btn" onClick={() => startRun()}>Noch eine Runde</button><button className="btn ghost" onClick={() => nav('home')}>Zur Übersicht</button></div>
    </>}
  </section>;
}
