import { useSyncExternalStore } from 'react';
import { kvLoad, kvSet } from './lib/db';
import { seedBooks, swapEnglishBook } from './lib/seed';
import { VERSION } from './changelog';

export type Lang = 'fr' | 'en';
export type SpeakLang = 'fr' | 'en' | 'de';
export type Mode = 'mix' | 'flash' | 'mc' | 'type' | 'listen' | 'build';
export type Dir = 'fd' | 'df' | 'mix';
/** level 0–5 (learning progress), miss = how often answered wrong */
/** up = day of the last level-up (max one per day), day/hits = correct answers today,
    due = next day the word should be repeated (spaced repetition, YYYY-MM-DD) */
export interface Item { id: string; kind: 'word' | 'sentence'; term: string; tr: string; ex?: string; level: number; miss?: number; sp?: number; up?: string; day?: string; hits?: number; fg?: string; due?: string; optional?: boolean; /** day the entry was created by the learner (no points that day, see answer() in Run.tsx) */ added?: string }
export interface Chapter { id: string; title: string; items: Item[] }
export interface Book { id: string; title: string; lang: Lang; chapters: Chapter[]; /** chapter the learner is working on now: new words in "Heute dran" come from it first */ cur?: string }
/** all !== false: learn every non-empty chapter, including ones added later. */
export interface LearnSet { ch: string[]; min: number; mode: Mode; dir: Dir; all?: boolean }
/** "Leichter lesen & schreiben" (LRS mode). Reading/listening helpers are set by the child,
    grading helpers (lenient, meaning) only behind the parents gate unless kidMayGrade. */
export interface Lrs {
  on: boolean; lenient: boolean; meaning: boolean; kidMayGrade: boolean;
  hideTimer: boolean; readAll: boolean; readable: boolean; noPercent: boolean;
}
export const LRS_OFF: Lrs = { on: false, lenient: false, meaning: false, kidMayGrade: false, hideTimer: false, readAll: false, readable: false, noPercent: false };
export interface Settings { auto: boolean; slow: boolean; piper: boolean; voices: Partial<Record<SpeakLang, string>>; lrs: Lrs; /** layout: 'kid' = three big tiles, 'teen' (default) = compact start page with five tabs */ layout?: 'kid' | 'teen'; /** daily goal in words (default 10) */ goal?: number;
  /** read the solution aloud after an answer; unset = derived from auto / LRS readAll (see sayMode in Run.tsx) */ sayAnswer?: SayAnswer }
export type SayAnswer = 'always' | 'wrong' | 'off';
export interface Data {
  v: 1; points: number; demo: boolean; bookId: string; books: Book[];
  settings: Settings; sets: Record<string, LearnSet>; games: Record<string, { best: number; plays: number }>;
  gameDay?: { d: string; n: number };
  /** per day: learning points, points from self-rated cards, streak bonuses */
  learnDay?: { d: string; n: number; flash: number; bonus: number; /** time-box bonuses given today */ tb?: number };
  /** first-start questions answered (book, reading help) */
  onboarded?: boolean;
  /** days in a row with the daily goal reached (last = most recent such day); no points, no penalty */
  streak?: { last: string; n: number };
  /** days on which something was answered correctly (last 60), for the weekly goal */
  days?: string[];
  /** how many new words were started today (limits the new words offered by "Heute dran") */
  newDay?: { d: string; n: Record<string, number> };
  /** version whose "Was ist neu?" page was last opened (new installs start at the current version) */
  seen?: string;
  /** day of the last backup file (YYYY-MM-DD) */
  backup?: string;
  /** 1 once the English sample book was switched to "The New Best Shots 1" (see swapEnglishBook) */
  enSwap?: 1;
}

export const LANGN: Record<SpeakLang, string> = { fr: 'Französisch', en: 'Englisch', de: 'Deutsch' };
export const MODES: Record<Mode, string> = { mix: 'Mix', flash: 'Karteikarten', mc: 'Multiple Choice', type: 'Eintippen', listen: 'Hören', build: 'Satzbau' };
export const MODEDESC: Record<Mode, string> = { mix: 'alles gemischt', flash: 'In Ruhe durchgehen', mc: 'aus 4 Antworten wählen', type: 'Übersetzung schreiben', listen: 'anhören, Bedeutung wählen', build: 'Satz aus Bausteinen' };
/** Points per correct answer: producing the word is worth more than recognising it. */
export const PTS: Record<Exclude<Mode, 'mix'>, number> = { flash: 1, mc: 8, listen: 10, type: 20, build: 20 };
/** Highest level a mode can lead to: self-rated cards and multiple choice don't make a word "learned". */
export const MAXLEVEL: Record<Exclude<Mode, 'mix'>, number> = { flash: 2, mc: 3, listen: 3, type: 5, build: 5 };
/** Points from mini games per day that count (games must not replace learning). */
export const GAME_PTS_PER_DAY = 30;
/** Learning points per day at full value; beyond that half (learning in small portions is better). */
export const LEARN_PTS_FULL = 300;
/** Beyond this many learning points a day nothing more is paid out; time-box bonuses at most TB_PER_DAY a day. */
export const LEARN_PTS_MAX = 450, TB_PER_DAY = 2;
/** Per day: points from self-rated cards, number of streak bonuses. */
export const FLASH_PTS_PER_DAY = 30, BONUS_PER_DAY = 6;
/** Local date as YYYY-MM-DD. */
export const today = () => new Date().toLocaleDateString('sv');
/** Date n days after d (both YYYY-MM-DD, local time). */
export const addDays = (d: string, n: number) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toLocaleDateString('sv'); };
/** Spaced repetition: days until a word is due again, by level after the answer. A word moves up one level per day at most,
    so answering it ten times in one day doesn't push its next date away. */
export const INTERVAL = [1, 1, 3, 7, 14, 30];
/** From level 3 on a word only moves up once half of its interval has passed, so practising it again right away
    ("Weiterlernen") can't fake a learned word. Levels 0-2 have intervals of at most 3 days and move up freely. */
export function spaced(it: { level?: number; due?: string }, t: string): boolean {
  const lv = it.level || 0;
  if (lv < 3 || !it.due || it.due <= t) return true;
  const left = Math.round((new Date(it.due + 'T12:00:00').getTime() - new Date(t + 'T12:00:00').getTime()) / 864e5);
  return left <= Math.floor(INTERVAL[Math.min(5, lv)] / 2);
}
/** Words per "Heute dran" session: due words first, plus a few new ones. */
export const DUE_MAX = 10, NEW_PER_DAY = 5;
export const GOAL_DEFAULT = 10;

export interface GameMeta { id: 'balloons' | 'penalty' | 'memory' | 'scramble' | 'arhunt' | 'maze'; n: string; need: number; d: string; /** not offered in the app for now */ hidden?: boolean }
export const GAMES: GameMeta[] = [
  { id: 'balloons', n: 'Luftballons', need: 200, d: 'Ballons steigen auf – tippe den mit der richtigen Vokabel an.' },
  { id: 'penalty', n: 'Vokabel-Elfmeter', need: 500, d: 'Schieß den Ball ins Eck mit der richtigen Vokabel.' },
  { id: 'memory', n: 'Memory', need: 800, d: 'Wort und Übersetzung als 3D-Kartenpaare finden.' },
  { id: 'scramble', n: 'Buchstabensalat', need: 1200, d: 'Buchstabenwürfel in die richtige Reihenfolge bringen.' },
  { id: 'arhunt', n: 'Vokabel-Jagd', need: 1600, d: 'Wörter schweben um dich herum – dreh dich mit dem Handy und finde sie.', hidden: true },
  { id: 'maze', n: 'Kugel-Labyrinth', need: 2400, d: 'Handy kippen und die Kugel zur richtigen Übersetzung rollen.' }
];
/** Games shown in the app (lists, unlock messages, counts). */
/** Chapter state for the learning path: mastered = at least 5 words and 80 % sure. */
export const chapterMastered = (c: Chapter) => c.items.filter(i => !i.optional).length >= 5 && prog(c.items) >= 80;
/** Remind about a backup file: some progress exists and the last backup is missing or at least 14 days old. */
export function backupDue(): boolean {
  const n = data.books.reduce((a, b) => a + b.chapters.reduce((c, ch) => c + ch.items.filter(i => (i.level || 0) >= 1).length, 0), 0);
  if (n < 20) return false;
  if (!data.backup) return true;
  return (Date.parse(today() + 'T12:00:00') - Date.parse(data.backup + 'T12:00:00')) / 86400000 >= 14;
}
export const SHOWN_GAMES = GAMES.filter(g => !g.hidden);

function fresh(): Data {
  return { v: 1, points: 0, demo: false, bookId: 'fr', books: seedBooks(), settings: { auto: true, slow: false, piper: true, voices: {}, lrs: { ...LRS_OFF } }, sets: {}, games: {}, onboarded: false, seen: VERSION, enSwap: 1 };
}

/** Points are also kept in localStorage, written synchronously, so a quick reload can't lose them. */
const PKEY = 'vokabel-points';
let data: Data = fresh();
let ver = 0;
const subs = new Set<() => void>();
let saveT: ReturnType<typeof setTimeout> | undefined;

/** Is this a usable saved state (also used for backup files)? Checks the shape of books, chapters and words, not only the version. */
const isItem = (i: unknown): i is Item => { const x = i as Item; return !!x && typeof x === 'object' && typeof x.id === 'string' && typeof x.term === 'string' && (x.tr === undefined || typeof x.tr === 'string') && (x.level === undefined || (typeof x.level === 'number' && isFinite(x.level))); };
export const validData = (d: unknown): d is Data => {
  const x = d as Data;
  return !!x && typeof x === 'object' && x.v === 1 && (x.points === undefined || typeof x.points === 'number') && Array.isArray(x.books)
    && x.books.every(b => b && typeof b.id === 'string' && typeof b.title === 'string' && Array.isArray(b.chapters)
      && b.chapters.every(c => c && typeof c.id === 'string' && Array.isArray(c.items) && c.items.every(isItem)));
};
/** Repair small defects instead of rejecting the whole state: missing/odd fields on books, chapters and words. */
export function repair(d: unknown): unknown {
  const x = d as Data;
  if (!x || typeof x !== 'object' || x.v !== 1 || !Array.isArray(x.books)) return d;
  const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v));
  const books = x.books.filter(b => b && typeof b === 'object' && typeof b.id === 'string').map(b => ({
    ...b, title: str(b.title), lang: b.lang === 'fr' ? 'fr' as const : 'en' as const,
    chapters: (Array.isArray(b.chapters) ? b.chapters : []).filter(c => c && typeof c === 'object' && typeof c.id === 'string').map(c => ({
      ...c, title: str(c.title),
      items: (Array.isArray(c.items) ? c.items : []).filter(i => i && typeof i === 'object' && typeof i.id === 'string' && typeof i.term === 'string').map(i => ({
        ...i, tr: str(i.tr), level: typeof i.level === 'number' && isFinite(i.level) ? i.level : 0 }))
    }))
  }));
  return { ...x, books };
}
const countItems = (d: unknown) => { const a = (v: unknown) => (Array.isArray(v) ? v : []); return a((d as Data)?.books).reduce((n, b) => n + a(b?.chapters).reduce((m: number, c) => m + a(c?.items).length, 0), 0); };
/** Upgrade older saved states to the current shape. Today there is only version 1; later versions get their step here. */
function migrate(d: unknown): unknown { return d; }
/** Keys that could pollute object prototypes are never taken over from a file. */
const BAD = new Set(['__proto__', 'constructor', 'prototype']);
function cleanKeys<T extends Record<string, unknown>>(o: T | undefined): T {
  const r = Object.create(null) as Record<string, unknown>;
  for (const k of Object.keys(o || {})) if (!BAD.has(k)) r[k] = (o as Record<string, unknown>)[k];
  return { ...r } as T;
}
const merge = (d: Data): Data => ({ ...fresh(), ...d, books: !d.books.length ? seedBooks() : d.books.map(b => ({ ...b, chapters: b.chapters.map(c => ({ ...c, items: c.items.map(i => ({ ...i, tr: i.tr ?? '', level: i.level ?? 0 })) })) })), sets: cleanKeys(d.sets), games: cleanKeys(d.games), settings: { ...fresh().settings, ...d.settings, lrs: { ...LRS_OFF, ...(d.settings?.lrs || {}) } } });

/** What went wrong with the stored data (shown as a banner; as long as it is set, nothing is written). */
export interface Health { load: '' | 'io' | 'invalid'; saveFailed: boolean; otherTab: boolean }
let health: Health = { load: '', saveFailed: false, otherTab: false };
const hsubs = new Set<() => void>();
const setHealth = (p: Partial<Health>) => { health = { ...health, ...p }; hsubs.forEach(f => f()); };
export function useHealth(): Health {
  return useSyncExternalStore(f => { hsubs.add(f); return () => hsubs.delete(f); }, () => health);
}
/** After a load problem: continue with empty data anyway (whatever can still be read is kept in the browser as "data-corrupt"). */
export async function startFresh(): Promise<boolean> {
  try {
    const old = await kvLoad('data');
    if (old !== undefined && !(await kvSet('data-corrupt', old))) return false;   // the copy failed (storage full?): keep the old data
  } catch { /* still unreadable: nothing to copy */ }
  setHealth({ load: '' }); store.update(() => {});
  return true;
}

/** Before a restore or reset: the current data stays in the browser under 'data-before-restore' (one copy). */
function keepOld() { if (!health.load) void kvSet('data-before-restore', data); }
/** Replace everything with the data of a backup file and write it at once (a quick reload must not lose it). */
export function replaceAll(d: Data) {
  keepOld();
  data = merge(d);
  setHealth({ load: '', otherTab: false });   // a loaded backup is valid data and this window is now the newer one: writing is allowed again
  try { localStorage.removeItem('vokabel-run'); } catch { /* no storage */ }
  store.update(() => {});
  flush(true);
}
export async function initStore() {
  let d: Data | undefined;
  try { d = await kvLoad<Data>('data'); } catch { setHealth({ load: 'io' }); return; }   // never write over data we could not read
  if (d !== undefined) {
    const raw = d;
    d = repair(migrate(d)) as Data;
    if (countItems(raw) > countItems(d)) void kvSet('data-corrupt', raw);   // repair() dropped words: keep the original
    if (!validData(d)) { void kvSet('data-corrupt', d); setHealth({ load: 'invalid' }); return; }   // keep a copy, never overwrite
    data = merge(d);
  }
  if (d && d.seen === undefined) data.seen = '';   // existing users see the "new" hint once
  if (d && d.onboarded === undefined) data.onboarded = true;   // existing users: no first-start questions
  if (d && !d.enSwap) { data.books = swapEnglishBook(data.books); data.enSwap = 1; }
  try { const lp = Number(localStorage.getItem(PKEY)); if (lp > data.points) data.points = lp; } catch { /* no storage */ }
  // a second tab or window of the app would overwrite this one's progress: tell it to reload
  try {
    chan = new BroadcastChannel('vokabeltraining');
    chan.onmessage = () => { if (!health.otherTab) setHealth({ otherTab: true }); };
  } catch { /* not available */ }
}
let chan: BroadcastChannel | undefined;
function write() {
  if (health.load || health.otherTab) return;   // unreadable stored data, or another window is newer: do not overwrite
  void kvSet('data', data).then(ok => {
    if (ok !== !health.saveFailed) setHealth({ saveFailed: !ok });
    if (ok) { try { chan?.postMessage(1); } catch { /* closed */ } }
  });
}
function flush(force = false) { if (saveT !== undefined || force) { clearTimeout(saveT); saveT = undefined; write(); } }
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => flush());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
}
export const store = {
  get: () => data,
  update(fn: (d: Data) => void) {
    fn(data); ver++; subs.forEach(f => f());
    try { localStorage.setItem(PKEY, String(data.points)); } catch { /* no storage */ }
    clearTimeout(saveT); saveT = setTimeout(() => { saveT = undefined; write(); }, 250);
  },
  reset() { keepOld(); data = fresh(); this.update(() => {}); }
};
export function useData(): Data {
  useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => ver);
  return data;
}
export const book = () => data.books.find(b => b.id === data.bookId) || data.books[0];
export const items = (b: Book) => b.chapters.flatMap(c => c.items);
/** Learning progress in percent; optional entries are never asked, so they don't count. */
/** How "sure" a word is today: its level, minus one step for every full interval (at least 3 days) it is overdue.
    The stored level stays untouched; the word simply shows as less sure until it is practised again. */
export function sureLevel(it: Item, t = today()): number {
  const lv = it.level || 0;
  if (!lv || !it.due || it.due >= t) return lv;
  const over = Math.round((new Date(t + 'T12:00:00').getTime() - new Date(it.due + 'T12:00:00').getTime()) / 864e5);
  return Math.max(0, lv - Math.floor(over / Math.max(3, INTERVAL[Math.min(5, lv)])));
}
/** Progress in percent: the sum of the "sure" levels (optional entries don't count). */
export const prog = (list: Item[]) => { const l = list.filter(i => !i.optional), t = today(); return l.length ? Math.round(l.reduce((s, i) => s + sureLevel(i, t), 0) / (5 * l.length) * 100) : 0; };
/** Words the learner keeps getting wrong: answered wrong before and not yet solid. */
export const hardItems = (b: Book) => items(b).filter(i => (i.miss || 0) > 0 && (i.level || 0) <= 2 && !(i.day === today() && (i.hits || 0) >= 2))
  .sort((x, y) => (y.miss || 0) - (x.miss || 0) || (x.level || 0) - (y.level || 0));
/** Is an LRS helper active (master switch on and the helper on)? */
export const lrsOn = (k: Exclude<keyof Lrs, 'on'>) => data.settings.lrs.on && !!data.settings.lrs[k];
/** Word pool for the mini games: words the learner has practised come first (hard ones first),
    new words only fill up to GAME_POOL so games stay practice, not guessing. Entries that share a
    term or a translation with an earlier one are dropped, so a right answer can't count as wrong. */
export const GAME_POOL = 8;
export function gameWords(b: Book): Item[] {
  const words = items(b).filter(i => i.kind === 'word' && !i.optional);
  const hard = new Set(hardItems(b));
  const known = words.filter(i => !isNew(i)).sort((x, y) => +hard.has(y) - +hard.has(x));
  const pool = known.length >= GAME_POOL ? known : [...known, ...words.filter(isNew)];
  const k = (t: string) => t.trim().toLowerCase(), terms = new Set<string>(), trs = new Set<string>(), out: Item[] = [];
  for (const it of pool) {
    if (terms.has(k(it.term)) || trs.has(k(it.tr))) continue;
    if (isNew(it) && out.length >= GAME_POOL) break; // new words only fill up
    terms.add(k(it.term)); trs.add(k(it.tr)); out.push(it);
  }
  return out;
}
export const unlocked = (g: GameMeta) => data.demo || data.points >= g.need;

export function loadSet(b: Book): LearnSet {
  const s = data.sets[b.id], ids = new Set(b.chapters.map(c => c.id));
  const filled = b.chapters.filter(c => c.items.length).map(c => c.id);
  if (s) return { ...s, ch: s.all === false ? s.ch.filter(id => ids.has(id)) : filled };
  return { ch: filled, min: 5, mode: 'mix', dir: 'fd', all: true };
}
export function storeSet(bookId: string, s: LearnSet) { store.update(d => { d.sets[bookId] = s; }); }

const practicable = (b: Book) => items(b).filter(i => !i.optional);
/** Words that should be repeated today: due date reached, or learned before due dates existed. Most overdue and lowest level first. */
export const dueItems = (b: Book) => practicable(b)
  .filter(i => i.due ? i.due <= today() : (i.level || 0) > 0 || (i.miss || 0) > 0)
  .sort((x, y) => (x.due || '0000').localeCompare(y.due || '0000') || (x.level || 0) - (y.level || 0));
/** A word that was never practised yet. */
export const isNew = (i: Item) => !i.due && !(i.level || 0) && !i.miss && !i.hits && !i.up;
/** Words never practised yet: the current chapter first (if the learner chose one), then book order. */
export const newItems = (b: Book) => {
  const cur = b.chapters.find(c => c.id === b.cur);
  const first = cur ? cur.items.filter(i => !i.optional && isNew(i)) : [];
  return [...first, ...practicable(b).filter(i => isNew(i) && !first.includes(i))];
};
/** Chapters that still hold never-practised words. */
const hasNew = (c: Chapter) => c.items.some(i => !i.optional && isNew(i));
/** The chapter the app suggests: the next one with new words after the current one, once the current one is
    mostly known (level 2+, at most 15 or 20 % of its words left on level 0-1) or has no new words left. */
export function suggestChapter(b: Book): Chapter | null {
  const idx = Math.max(0, b.chapters.findIndex(c => c.id === b.cur));
  const c = b.chapters[idx];
  if (!c) return null;
  const w = c.items.filter(i => !i.optional), rest = w.filter(i => (i.level || 0) < 2).length;
  if (w.length && hasNew(c) && rest > Math.min(15, Math.ceil(w.length * 0.2))) return null;
  return b.chapters.slice(idx + 1).find(hasNew) || (b.chapters.slice(0, idx).find(hasNew) ?? null);
}
/** New words started today, per book (every book has its own daily allowance). */
export const newToday = (bookId: string) => (data.newDay && data.newDay.d === today() ? data.newDay.n[bookId] || 0 : 0);
export const noteNew = (bookId: string) => store.update(d => { const t = today(), n = d.newDay && d.newDay.d === t ? d.newDay.n : {}; d.newDay = { d: t, n: { ...n, [bookId]: (n[bookId] || 0) + 1 } }; });
/** What "Heute dran" practises: up to DUE_MAX due words plus up to NEW_PER_DAY new ones (fewer new ones if many are due). */
export function todayList(b: Book): { due: Item[]; fresh: Item[]; dueTotal: number } {
  const lrs = data.settings.lrs.on, dueMax = lrs ? 8 : DUE_MAX, newMax = lrs ? 3 : NEW_PER_DAY;
  const all = dueItems(b), backlog = all.length > dueMax * 2;
  // with a backlog: weaker words first, among equal levels the more recent ones; old ones come later (levels are never reset)
  const pool = backlog ? [...all].sort((x, y) => (x.level || 0) - (y.level || 0) || (y.due || '').localeCompare(x.due || '')) : all;
  const due = pool.slice(0, dueMax);
  const quota = all.length > 30 ? 0 : Math.max(0, newMax - newToday(b.id));
  const fresh = newItems(b).slice(0, due.length >= dueMax ? Math.min(2, quota) : quota);
  return { due, fresh, dueTotal: all.length };
}
/** Extra new words offered after "Heute dran" is done (only while nothing is overdue in bulk). */
export const NEW_MORE = 3;
export function moreNew(b: Book): Item[] {
  if (dueItems(b).length > 30) return [];
  return newItems(b).slice(0, data.settings.lrs.on ? 2 : NEW_MORE);
}
export const goalOf = () => data.settings.goal || GOAL_DEFAULT;
/** Goal reached: enough words today, or everything that was due and new today is done (at least 5 words) - the plan can run out of words. */
export const goalMet = () => {
  const n = doneToday(), g = goalOf();
  if (n >= g) return true;
  const l = todayList(book());
  return n >= Math.min(5, g) && !l.due.length && !l.fresh.length;
};
/** Distinct words answered correctly today, across all books. */
export const doneToday = () => { const t = today(); return data.books.reduce((n, b) => n + items(b).filter(i => i.day === t && (i.hits || 0) > 0).length, 0); };
/** Days in a row with the goal reached, for display (0 when the chain is broken; nothing is shown then). */
export const streakDays = () => { const s = data.streak, t = today(); return s && (s.last === t || s.last === addDays(t, -1)) ? s.n : 0; };
/** Call after a correct answer; returns true the moment today's goal is reached for the first time. */
/** Remember that the learner practised today. */
export function noteDay() {
  const t = today(), d0 = data.days || [];
  if (d0.includes(t)) return;
  store.update(d => { d.days = [...(d.days || []).filter(x => x < t).slice(-59), t]; });
}
/** Days practised in the current week (Monday to today). */
export function weekDays(): number {
  const t = today(), dow = (new Date(t + 'T12:00:00').getDay() + 6) % 7, start = addDays(t, -dow);
  return (data.days || []).filter(x => x >= start && x <= t).length;
}
export const WEEK_GOAL = 4;
/** Words that will be due tomorrow (or are still overdue): for the preview after "Heute dran". */
export const dueTomorrow = (b: Book) => { const t = addDays(today(), 1); return practicable(b).filter(i => i.due && i.due <= t).length; };
export function noteGoal(): boolean {
  const t = today();
  if (data.streak?.last === t || !goalMet()) return false;
  store.update(d => { d.streak = { last: t, n: d.streak && d.streak.last === addDays(t, -1) ? d.streak.n + 1 : 1 }; });
  return true;
}
/** Words known by meaning but misspelt lately (sp = spelling level, lowered by slips in the lenient LRS check). */
export const spellItems = (b: Book) => practicable(b).filter(i => i.kind === 'word' && i.sp !== undefined && i.sp <= 1);
/** Earliest due date after today, for "nothing due today" hints. */
export const nextDue = (b: Book) => practicable(b).map(i => i.due).filter((x): x is string => !!x && x > today()).sort()[0];
