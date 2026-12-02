import { useSyncExternalStore } from 'react';
import { kvGet, kvSet } from './lib/db';
import { seedBooks } from './lib/seed';

export type Lang = 'fr' | 'en';
export type SpeakLang = 'fr' | 'en' | 'de';
export type Mode = 'mix' | 'flash' | 'mc' | 'type' | 'listen' | 'build';
export type Dir = 'fd' | 'df' | 'mix';
/** level 0–5 (learning progress), miss = how often answered wrong */
/** up = day of the last level-up (max one per day), day/hits = correct answers today */
export interface Item { id: string; kind: 'word' | 'sentence'; term: string; tr: string; ex?: string; level: number; miss?: number; sp?: number; up?: string; day?: string; hits?: number; optional?: boolean }
export interface Chapter { id: string; title: string; items: Item[] }
export interface Book { id: string; title: string; lang: Lang; chapters: Chapter[] }
/** all !== false: learn every non-empty chapter, including ones added later. */
export interface LearnSet { ch: string[]; min: number; mode: Mode; dir: Dir; all?: boolean }
/** "Leichter lesen & schreiben" (LRS mode). Reading/listening helpers are set by the child,
    grading helpers (lenient, meaning) only behind the parents gate unless kidMayGrade. */
export interface Lrs {
  on: boolean; lenient: boolean; meaning: boolean; kidMayGrade: boolean;
  hideTimer: boolean; readAll: boolean; readable: boolean; noPercent: boolean;
}
export const LRS_OFF: Lrs = { on: false, lenient: false, meaning: false, kidMayGrade: false, hideTimer: false, readAll: false, readable: false, noPercent: false };
export interface Settings { auto: boolean; slow: boolean; piper: boolean; voices: Partial<Record<SpeakLang, string>>; lrs: Lrs }
export interface Data {
  v: 1; points: number; demo: boolean; bookId: string; books: Book[];
  settings: Settings; sets: Record<string, LearnSet>; games: Record<string, { best: number; plays: number }>;
  gameDay?: { d: string; n: number };
  /** per day: learning points, points from self-rated cards, streak bonuses */
  learnDay?: { d: string; n: number; flash: number; bonus: number };
  /** first-start questions answered (book, reading help) */
  onboarded?: boolean;
}

export const LANGN: Record<SpeakLang, string> = { fr: 'Französisch', en: 'Englisch', de: 'Deutsch' };
export const MODES: Record<Mode, string> = { mix: 'Mix', flash: 'Karteikarten', mc: 'Multiple Choice', type: 'Eintippen', listen: 'Hören', build: 'Satzbau' };
export const MODEDESC: Record<Mode, string> = { mix: 'alles gemischt', flash: 'umdrehen, selbst bewerten', mc: 'aus 4 Antworten wählen', type: 'Übersetzung schreiben', listen: 'anhören, Bedeutung wählen', build: 'Satz aus Bausteinen' };
/** Points per correct answer: producing the word is worth more than recognising it. */
export const PTS: Record<Exclude<Mode, 'mix'>, number> = { flash: 1, mc: 8, listen: 10, type: 20, build: 20 };
/** Highest level a mode can lead to: self-rated cards and multiple choice don't make a word "learned". */
export const MAXLEVEL: Record<Exclude<Mode, 'mix'>, number> = { flash: 2, mc: 3, listen: 5, type: 5, build: 5 };
/** Points from mini games per day that count (games must not replace learning). */
export const GAME_PTS_PER_DAY = 30;
/** Learning points per day at full value; beyond that half (learning in small portions is better). */
export const LEARN_PTS_FULL = 300;
/** Per day: points from self-rated cards, number of streak bonuses. */
export const FLASH_PTS_PER_DAY = 30, BONUS_PER_DAY = 6;
/** Local date as YYYY-MM-DD. */
export const today = () => new Date().toLocaleDateString('sv');

export interface GameMeta { id: 'balloons' | 'memory' | 'scramble' | 'maze'; n: string; need: number; d: string }
export const GAMES: GameMeta[] = [
  { id: 'balloons', n: 'Luftballons', need: 100, d: 'Ballons steigen auf – tippe den mit der richtigen Vokabel an.' },
  { id: 'memory', n: 'Memory', need: 400, d: 'Wort und Übersetzung als 3D-Kartenpaare finden.' },
  { id: 'scramble', n: 'Buchstabensalat', need: 900, d: 'Buchstabenwürfel in die richtige Reihenfolge bringen.' },
  { id: 'maze', n: 'Kugel-Labyrinth', need: 1600, d: 'Handy kippen und die Kugel zur richtigen Übersetzung rollen.' }
];

function fresh(): Data {
  return { v: 1, points: 0, demo: false, bookId: 'fr', books: seedBooks(), settings: { auto: true, slow: false, piper: true, voices: {}, lrs: { ...LRS_OFF } }, sets: {}, games: {}, onboarded: false };
}

/** Points are also kept in localStorage, written synchronously, so a quick reload can't lose them. */
const PKEY = 'vokabel-points';
let data: Data = fresh();
let ver = 0;
const subs = new Set<() => void>();
let saveT: ReturnType<typeof setTimeout> | undefined;

export async function initStore() {
  const d = await kvGet<Data>('data');
  if (d && d.v === 1 && Array.isArray(d.books)) data = { ...fresh(), ...d, settings: { ...fresh().settings, ...d.settings, lrs: { ...LRS_OFF, ...(d.settings?.lrs || {}) } } };
  if (d && d.onboarded === undefined) data.onboarded = true;   // existing users: no first-start questions
  try { const lp = Number(localStorage.getItem(PKEY)); if (lp > data.points) data.points = lp; } catch { /* no storage */ }
}
const flush = () => { if (saveT !== undefined) { clearTimeout(saveT); saveT = undefined; void kvSet('data', data); } };
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
}
export const store = {
  get: () => data,
  update(fn: (d: Data) => void) {
    fn(data); ver++; subs.forEach(f => f());
    try { localStorage.setItem(PKEY, String(data.points)); } catch { /* no storage */ }
    clearTimeout(saveT); saveT = setTimeout(() => { saveT = undefined; void kvSet('data', data); }, 250);
  },
  reset() { data = fresh(); this.update(() => {}); }
};
export function useData(): Data {
  useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => ver);
  return data;
}
export const book = () => data.books.find(b => b.id === data.bookId) || data.books[0];
export const items = (b: Book) => b.chapters.flatMap(c => c.items);
export const prog = (list: Item[]) => list.length ? Math.round(list.reduce((s, i) => s + (i.level || 0), 0) / (5 * list.length) * 100) : 0;
/** Words the learner keeps getting wrong: answered wrong before and not yet solid. */
export const hardItems = (b: Book) => items(b).filter(i => (i.miss || 0) > 0 && (i.level || 0) <= 2 && !(i.day === today() && (i.hits || 0) >= 2))
  .sort((x, y) => (y.miss || 0) - (x.miss || 0) || (x.level || 0) - (y.level || 0));
/** Is an LRS helper active (master switch on and the helper on)? */
export const lrsOn = (k: Exclude<keyof Lrs, 'on'>) => data.settings.lrs.on && !!data.settings.lrs[k];
export const unlocked = (g: GameMeta) => data.demo || data.points >= g.need;

export function loadSet(b: Book): LearnSet {
  const s = data.sets[b.id], ids = new Set(b.chapters.map(c => c.id));
  const filled = b.chapters.filter(c => c.items.length).map(c => c.id);
  if (s) return { ...s, ch: s.all === false ? s.ch.filter(id => ids.has(id)) : filled };
  return { ch: filled, min: 5, mode: 'mix', dir: 'fd', all: true };
}
export function storeSet(bookId: string, s: LearnSet) { store.update(d => { d.sets[bookId] = s; }); }
