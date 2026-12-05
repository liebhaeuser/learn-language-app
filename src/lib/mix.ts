/* Mix mode: how the next question is asked. Pure functions (no store, no DOM, no randomness unless passed in),
   so the rules can be unit-tested (tests/regression/mixtest.mjs).
   Rules: self-rated cards are never picked in the mix (they stay a mode of their own). A word met for the first
   time in a round is shown once as a "new word" card (no rating, no points, no level/streak/due change) and is
   asked right after it with multiple choice. Sentences always use sentence building. */
export type CheckedMode = 'mc' | 'type' | 'listen' | 'build';
export interface MixItem { id: string; kind: 'word' | 'sentence'; level?: number; due?: string; miss?: number; hits?: number; up?: string }
/** Per round: words already introduced, and the word to ask right after its intro card. */
export interface MixRound { introduced: string[]; pending?: string }
export interface MixOpts { voice: boolean; rnd?: () => number }

/** Never practised (same rule as isNew in state.ts). */
export const neverPractised = (i: MixItem) => !i.due && !(i.level || 0) && !i.miss && !i.hits && !i.up;
/** A word that was never practised gets the "new word" card once per round; sentences never. */
export const needsIntro = (i: MixItem, introduced: readonly string[]) => i.kind === 'word' && neverPractised(i) && !introduced.includes(i.id);

/** Checked way of asking an item in the mix. Typing from level 2 on, listening only with a voice.
    Right after the intro card a word is asked with multiple choice. */
export function mixMode(i: MixItem, o: MixOpts & { afterIntro?: boolean }): CheckedMode {
  if (i.kind === 'sentence') return 'build';
  if (o.afterIntro) return 'mc';
  const opts: CheckedMode[] = ['mc'];
  if ((i.level || 0) >= 2) opts.push('type');
  if (o.voice) opts.push('listen');
  return opts[Math.min(opts.length - 1, Math.floor((o.rnd || Math.random)() * opts.length))];
}

/** Next step of a mix round: the pending word right after its intro, otherwise a freshly picked item, which is
    either introduced (intro: true) or asked. Returns a new round state; the items are never changed. */
export function mixNext<T extends MixItem>(round: MixRound, pickItem: () => T, find: (id: string) => T | undefined, o: MixOpts):
  { it: T; intro: boolean; mode: CheckedMode; round: MixRound } {
  if (round.pending) {
    const it = find(round.pending);
    if (it) return { it, intro: false, mode: mixMode(it, { ...o, afterIntro: true }), round: { introduced: round.introduced } };
  }
  const it = pickItem();
  if (needsIntro(it, round.introduced)) return { it, intro: true, mode: 'mc', round: { introduced: [...round.introduced, it.id], pending: it.id } };
  return { it, intro: false, mode: mixMode(it, o), round: { introduced: round.introduced } };
}
