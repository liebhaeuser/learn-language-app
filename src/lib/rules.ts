/* Learning rules: level, next due day, points, wrong answers to offer. Pure (no store, no DOM, type imports only),
   so they can be unit-tested in Node (tests/regression/rules.mjs). */
import type { Item, Mode } from '../state';
import type { CheckResult } from './text';

type QMode = Exclude<Mode, 'mix'>;
/** Points per correct answer: producing the word is worth more than recognising it. */
export const PTS: Record<QMode, number> = { flash: 1, mc: 8, listen: 10, type: 20, build: 20 };
/** Highest level a mode can lead to: self-rated cards and multiple choice don't make a word "learned". */
export const MAXLEVEL: Record<QMode, number> = { flash: 2, mc: 3, listen: 3, type: 5, build: 5 };
/** Learning points per day at full value; beyond that half (learning in small portions is better). */
export const LEARN_PTS_FULL = 300;
/** Beyond this many learning points a day nothing more is paid out; time-box bonuses at most TB_PER_DAY a day. */
export const LEARN_PTS_MAX = 450, TB_PER_DAY = 2;
/** Per day: points from self-rated cards, number of streak bonuses. */
export const FLASH_PTS_PER_DAY = 30, BONUS_PER_DAY = 6;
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

const FORGIVE_DAYS = 7;
/** A correct answer: at most one level per word and day, and only as high as the mode proves. Changes `it`.
    quick = passed the "Kannte ich schon" test. */
export function onCorrect(it: Item, res: 'ok' | 'almost', mode: QMode, t: string, quick = false): void {
  const before = it.level || 0, max = MAXLEVEL[mode];
  it.hits = it.day === t ? (it.hits || 0) + 1 : 1;
  // "almost" keeps the level (only a clean answer moves a word up)
  // a word that slipped within the last FORGIVE_DAYS days is not promoted again right away: it is asked again after a shorter interval
  const lapse = before >= 3 && !!it.fg && addDays(it.fg, FORGIVE_DAYS) > t;
  const up = res === 'ok' && !lapse && it.up !== t && before < max && spaced(it, t);
  if (up) { it.level = before + 1; it.up = t; }
  it.day = t;
  const lv = it.level || 0, open = !it.due || it.due <= t;
  // next date by the new level; a word answered again before it is due keeps its date unless it moved up
  if (res === 'almost') it.due = addDays(t, 1);
  else if (lapse && open) it.due = addDays(t, INTERVAL[Math.max(1, lv - 1)]);
  else if (!up && lv >= max && lv < 5 && open) it.due = addDays(t, 1);   // this mode can't prove more: ask again soon with a better one
  else if (up || open) it.due = addDays(t, INTERVAL[Math.min(5, lv)]);
  // quick test passed on a never-practised word: it counts as known and starts at level 2
  if (quick && res === 'ok' && before === 0) { it.level = 2; it.up = t; it.due = addDays(t, INTERVAL[2]); }
}
/** A wrong answer: due tomorrow, no promotion today. From level 2 up the first slip is forgiven (level stays);
    a second one within FORGIVE_DAYS lowers it. neu = new word: "not yet known" is no mistake. Changes `it`. */
export function onWrong(it: Item, neu: boolean, t: string): void {
  const forgiven = !neu && (it.level || 0) >= 2 && !(it.fg && addDays(it.fg, FORGIVE_DAYS) > t);
  if (forgiven) it.fg = t; else it.level = Math.max(0, (it.level || 0) - 1);
  if (!neu) it.miss = (it.miss || 0) + 1;
  it.due = addDays(t, 1); it.up = t;
}

export interface PointsIn {
  res: CheckResult; mode: QMode; /** letter tiles for a single word */ letters?: boolean;
  /** correct answers for this word today, including this one */ hits: number; levelBefore: number;
  /** entry that proves nothing (see trivial() in Run.tsx) or was made today */ worthless: boolean;
  /** current streak if this answer counts for it, else 0 */ streak: number;
  day: { n: number; flash: number; bonus: number }; round: { flash: number; bonus: number };
}
/** Points of a correct answer. flash = the part that counts against the card limits, bonus = streak bonus included. */
export function pointsFor(c: PointsIn): { p: number; flash: number; bonus: boolean } {
  const base = c.mode === 'build' && c.letters ? 12 : PTS[c.mode];   // letter tiles for a single word help a lot: fewer points
  let p = c.res === 'ok' ? base : Math.ceil(base / 2);
  if (c.hits >= 3) p = Math.ceil(p / 2);
  if (c.levelBefore >= 5) p = Math.ceil(p / 2);
  if (c.day.n >= LEARN_PTS_MAX) p = 0; else if (c.day.n >= LEARN_PTS_FULL) p = Math.ceil(p / 2);
  if (c.worthless) p = 0;
  let flash = 0;
  if (c.mode === 'flash') flash = p = Math.min(p, Math.max(0, 15 - c.round.flash), Math.max(0, FLASH_PTS_PER_DAY - c.day.flash));
  const bonus = p > 0 && c.streak > 0 && c.streak % 5 === 0 && c.round.bonus < 3 && c.day.bonus < BONUS_PER_DAY;
  return { p: bonus ? p + 10 : p, flash, bonus };
}

/** Wrong answers that can be offered next to the solution. An entry with the same question ("glass" = Glas / Brille,
    or two words with one translation) would be a second right answer, so it is left out. */
export function distractors(all: Item[], it: Item, key: 'term' | 'tr'): string[] {
  const asked = key === 'tr' ? 'term' : 'tr', k = (s: string) => s.trim().toLowerCase();
  const right = new Set(all.filter(x => k(x[asked]) === k(it[asked])).map(x => k(x[key]))).add(k(it[key]));
  return [...new Set(all.filter(x => x.kind === it.kind && !right.has(k(x[key]))).map(x => x[key]))];
}
