/* Short labels for the mini games. Book entries can be whole phrases ("to like / dislike doing sports /
   playing football / …", "to enjoy … (verb + -ing)") that don't fit on a balloon, a card or a goal sign.
   Games get display copies of the items (same id): bracketed notes and "…" are dropped, the German side
   keeps only its first meaning, and entries that are still too long are only used if there are too few
   short ones. Learning progress is never touched here. */

/** Remove "(name of school)", "[…]" notes and ellipses; keep the rest as written. */
export function gameLabel(t: string): string {
  const s = (t || '')
    .replace(/(^|\s)[([][^)\]]*[)\]]/g, '$1')
    .replace(/…|\.{3}/g, ' ')
    .replace(/\s+([,;:])/g, '$1').replace(/\s+/g, ' ').trim()
    .replace(/^[,;:/\s-]+|[,;:/\s-]+$/g, '');
  return s || (t || '').trim();
}

/** German side: only the first meaning ("vertrauenswürdig, glaubhaft, zuverlässig" → "vertrauenswürdig"). */
export function gameTr(t: string): string {
  const s = gameLabel(t), first = s.split(/\s*[,;]\s+/)[0];
  return first || s;
}

/** Fits on the smallest game label (penalty goal sign, memory card) without shrinking to unreadable. */
export const MAX_CHARS = 20, MAX_WORD = 13;
export function fitsGame(t: string): boolean {
  return t.length <= MAX_CHARS && t.split(/[\s/]+/).every(w => w.length <= MAX_WORD);
}

export interface GameItem { id: string; term: string; tr: string }
/** Display copies for a game, short entries first. `min` = how many the game wants at least. */
export function gameItems<T extends GameItem>(words: readonly T[], min = 8): T[] {
  const k = (t: string) => t.toLowerCase();
  const short: T[] = [], long: T[] = [], terms = new Set<string>(), trs = new Set<string>();
  for (const it of words) {
    const c = { ...it, term: gameLabel(it.term), tr: gameTr(it.tr) };
    // shortening can make two entries look the same ("dünn" for "skinny" and "slim / thin") – keep the first
    if (terms.has(k(c.term)) || trs.has(k(c.tr))) continue;
    terms.add(k(c.term)); trs.add(k(c.tr));
    (fitsGame(c.term) && fitsGame(c.tr) ? short : long).push(c);
  }
  // fill up with the shortest of the long ones
  long.sort((a, b) => Math.max(a.term.length, a.tr.length) - Math.max(b.term.length, b.tr.length));
  return short.length >= min ? short : [...short, ...long.slice(0, min - short.length)];
}
