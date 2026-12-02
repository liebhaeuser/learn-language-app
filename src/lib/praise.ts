import { rnd } from './text';

/* Feedback texts. Chosen by situation first, then at random inside the pool, never the same text as the
   last ones of that pool. Restrained on purpose (process instead of person, no superlatives): 10-16 year olds find
   exaggeration embarrassing. LRS pools use plain, short words. */
const OK = ['Richtig.', 'Stimmt.', 'Genau.', 'Passt.', 'Sitzt.', 'Gut gemerkt.', 'Weiter so.', 'Korrekt.'];
const OK_LRS = ['Richtig.', 'Genau.', 'Gut.', 'Stimmt.', 'Passt.', 'Gut gemerkt.', 'Das sitzt.', 'Stark.'];
const COMEBACK = ['Diesmal sitzt es.', 'Dranbleiben lohnt sich.', 'Vom Fehler gelernt.', 'Jetzt hast du es.', 'Das Üben wirkt.', 'Nicht mehr falsch.'];
const COMEBACK_LRS = ['Diesmal sitzt es.', 'Jetzt hast du es.', 'Das Üben hilft.', 'Gut gemerkt.'];
const STREAK5 = ['5 in Folge.', 'Gute Serie.', 'Konzentriert dabei.', 'Läuft gerade.', 'Du bleibst dran.'];
const STREAK10 = ['10 in Folge.', 'Sehr konzentriert.', 'Starke Serie.', 'Das läuft.'];
const STREAK_LRS = ['Gut dabei.', 'Es läuft.', 'Du bleibst dran.', 'Ruhig und sicher.'];
const ALMOST = ['Fast – nur ein Detail.', 'Sehr nah dran.', 'Beinahe, schau genau.', 'Knapp daneben.', 'Fast richtig.'];
const ALMOST_LRS = ['Fast. Schau genau.', 'Ganz nah dran.', 'Fast richtig.', 'Gut versucht.'];
const WRONG = ['Kein Problem, kommt wieder.', 'Das üben wir nochmal.', 'Noch nicht.', 'Fehler gehören dazu.', 'Gleich nochmal versuchen.', 'Das sitzt bald.'];
const WRONG_LRS = ['Noch nicht.', 'Das üben wir nochmal.', 'Kommt bald wieder.', 'Nicht schlimm.'];
export const GOAL = ['Tagesziel geschafft.', 'Das Tagesziel steht.', 'Tagesziel erreicht – gut gelernt.', 'Heute hast du dein Tagesziel geschafft.'];
const DONE_ALL = ['Fehlerfrei – das war konzentriert.', 'Alles richtig. Stark.', 'Keine Fehler. Sehr sicher heute.'];
const DONE_90 = ['Das sitzt – starke Runde.', 'Sehr sicher heute.'];
const DONE_70 = ['Solide Runde.', 'Gute Basis, der Rest kommt.'];
const DONE_40 = ['Guter Anfang – wiederhol die Fehler, dann sitzen sie.', 'Einiges sitzt schon, der Rest folgt.'];
const DONE_LOW = ['Dranbleiben zahlt sich aus.', 'Neue Wörter sind Arbeit – morgen wird es leichter.'];
const DONE_LRS = ['Geschafft. Gut gemacht.', 'Du hast geübt. Das zählt.', 'Gut drangeblieben.', 'Viele Wörter sitzen schon.', 'Jede Runde hilft.'];

const hist: Record<string, string[]> = {};
/** Random text from the pool, not one of the last 3 used for this key (and never the same twice in a row). */
export function pick(key: string, pool: string[]): string {
  const h = hist[key] || (hist[key] = []);
  let list = pool.filter(x => !h.includes(x));
  if (!list.length) list = pool.filter(x => x !== h[h.length - 1]);
  const r = list[rnd(list.length)] ?? pool[0];
  h.push(r); if (h.length > 3) h.shift();
  return r;
}

export interface PraiseCtx { res: 'ok' | 'almost' | 'no'; lrs: boolean; /** this answer counted for the streak: current streak length, else 0 */ streak: number; /** earlier mistakes with this word and its level before the answer */ miss: number; level: number }
/** One short feedback line, by situation: mistake, almost, comeback (was wrong before), streak milestone, otherwise plain. */
export function praiseFor(c: PraiseCtx): string {
  if (c.res === 'no') return pick(c.lrs ? 'wl' : 'w', c.lrs ? WRONG_LRS : WRONG);
  if (c.res === 'almost') return pick(c.lrs ? 'al' : 'a', c.lrs ? ALMOST_LRS : ALMOST);
  if (c.miss > 0 && c.level <= 2) return pick(c.lrs ? 'cl' : 'c', c.lrs ? COMEBACK_LRS : COMEBACK);
  if (c.streak > 0 && c.streak % 5 === 0) return c.lrs ? pick('sl', STREAK_LRS) : pick(c.streak >= 10 ? 's10' : 's5', c.streak >= 10 ? STREAK10 : STREAK5);
  const k = c.lrs ? 'ol' : 'o', h = hist[k] || (hist[k] = []);
  if (Math.random() < 0.55 && h[h.length - 1] !== 'Richtig.') { h.push('Richtig.'); if (h.length > 3) h.shift(); return 'Richtig.'; }   // most routine answers just get "Richtig."
  return pick(k, c.lrs ? OK_LRS : OK);
}
/** Result headline: by share of correct answers, in LRS mode without numbers. */
export function verdict(pct: number, wrong: number, lrs: boolean): string {
  if (lrs) return pick('dl', wrong ? DONE_LRS : ['Alles richtig. Stark.']);
  return pick('d' + (wrong ? (pct >= 90 ? 9 : pct >= 70 ? 7 : pct >= 40 ? 4 : 0) : 'x'), !wrong ? DONE_ALL : pct >= 90 ? DONE_90 : pct >= 70 ? DONE_70 : pct >= 40 ? DONE_40 : DONE_LOW);
}
