export const rnd = (n: number) => Math.floor(Math.random() * n);
export function shuffle<T>(a: T[]): T[] {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) { const j = rnd(i + 1); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}
export const uid = () => Math.random().toString(36).slice(2, 9);
export const isSent = (t: string) => /[.?!]\s*$/.test(t.trim()) && t.trim().split(/\s+/).length >= 3;

export const norm = (s: string) => s.toLowerCase().replace(/[’`´]/g, "'").replace(/[.,!?;:«»"()]/g, ' ').replace(/\s+/g, ' ').trim();
export const deacc = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');

export function lev(a: string, b: string): number {
  let p = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    p = c;
  }
  return p[b.length];
}

/** Edit distance that counts a swap of two neighbouring letters as one typo (optimal string alignment). */
export function dlev(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    const c = a[i - 1] === b[j - 1] ? 0 : 1;
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}

/* Dictionary placeholders: "etw." / "jdm." are written out, English "sth" / "sb" are optional. */
const PLACEHOLDERS: [RegExp, string][] = [
  [/\betw\.?(?=\s|$)/g, 'etwas'], [/\bjdm\.?(?=\s|$)/g, 'jemandem'], [/\bjdn\.?(?=\s|$)/g, 'jemanden'], [/\bjds\.?(?=\s|$)/g, 'jemandes'],
  [/\b(sth|sb|s\.th\.|s\.b\.|qn|qc|qqn|qqch)\.?(?=\s|$)/g, ''], [/\b(something|somebody|someone)\b/g, '']
];
/** In set phrases (not sentences) the possessive is interchangeable: "make up your/my mind". */
const POSS = /\b(your|my|his|her|their|our|one's)\b/g;
const expand = (s: string) => {
  const t = PLACEHOLDERS.reduce((x, [re, r]) => x.replace(re, r), s.toLowerCase());
  return /[.?!]\s*$/.test(t) || t.split(/\s+/).length > 6 ? t : t.replace(POSS, "one's");
};
/** Umlauts typed without the special keys count as correct (ae = ä, oe = ö, ue = ü, ss = ß). */
const translit = (s: string) => s.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
  // British and American spelling count the same (colour/color, apologise/apologize, centre/center, travelled/traveled)
  .replace(/(b|ol|av|on|um|ig|ap|avi)our/g, '$1or').replace(/is(e|ed|es|ing|ation)\b/g, 'iz$1').replace(/ys(e|ed|es|ing)\b/g, 'yz$1').replace(/tre\b/g, 'ter')// only words where British doubles the l: "filled" / "filed" must stay different
  .replace(/(trave|cance|labe|mode|leve|signa|fue|jewe|counse|marve|quarre|tota|equa|tunne|pane|peda|dia|riva)ll(ed|ing|er)/g, '$1l$2');
/** A whole sentence: starts with a capital, has several words and ends like a sentence (not with a dictionary abbreviation). */
const wholeSentence = (s: string) => /^\P{L}*\p{Lu}/u.test(s) && /\s/.test(s.trim()) && /[.?!]["»“”)]*\s*$/.test(s) && !/\b(etw|jdm|jdn|jds|sth|sb|etc|usw)\.\s*$/i.test(s);
/** Alternatives of an answer. Words split at , ; / - in a sentence the comma belongs to the sentence, only " / " separates. */
export const alternatives = (ans: string) => ans.split(wholeSentence(ans) ? /\s+\/\s+/ : /\s*[,;/]\s*/);
/** All accepted spellings of an answer: every alternative, with and without the parts in brackets. */
export function variants(ans: string): string[] {
  const out = new Set<string>();
  for (const a of [ans, ...alternatives(ans)]) {
    for (const x of [a.replace(/[()]/g, ''), a.replace(/\([^)]*\)/g, '')]) {
      const v = norm(expand(x)); if (v) out.add(v);
      if (v.startsWith('to ')) out.add(v.slice(3));   // "to" in front of English verbs is optional
    }
  }
  return [...out];
}

export type CheckResult = 'ok' | 'almost' | 'no';
/** Definite and indefinite article of the same gender and number: not a gender mistake. */
const SAME_GENDER = ['le un', 'la une', "l' un", "l' une", 'les des', 'der ein', 'das ein', 'die eine', 'den einen'];
const sameGender = (a: string, b: string) => SAME_GENDER.includes(a + ' ' + b) || SAME_GENDER.includes(b + ' ' + a);
/** Checks a typed answer: correct, almost (accents, article, one typo) or wrong. */
export function check(input: string, ans: string): CheckResult {
  const v = norm(expand(input));
  const opts = variants(ans);
  if (opts.some(o => o === v || translit(o) === translit(v))) return 'ok';
  const flat = (s: string) => deacc(translit(s));
  const ART = /^(?:(der|die|das|den|ein|eine|le|la|les|un|une|the|an|a|to) |(l'))/;
  const art = (s: string) => flat(s).replace(ART, '');
  const artOf = (s: string) => { const m = flat(s).match(ART); return m ? (m[1] || m[2]) : ''; };
  // a different article with the same noun is a gender mistake (la chat, die Hund): wrong
  if (opts.some(o => artOf(o) && artOf(v) && artOf(o) !== artOf(v) && !sameGender(artOf(o), artOf(v)) && art(o) === art(v) && !['the', 'a', 'an', 'to'].includes(artOf(o)))) return 'no';
  if (opts.some(o => flat(o) === flat(v) || art(o) === art(v) || (o.length > 4 && dlev(flat(o), flat(v)) <= (o.length > 9 ? 2 : 1)))) return 'almost';
  return 'no';
}

/** Could the typed answer be a valid alternative (typo, synonym) rather than a random guess? Used to offer "Ich hatte recht". */
export function plausible(input: string, ans: string): boolean {
  const v = deacc(translit(norm(expand(input))));
  if (v.replace(/[^a-z]/g, '').length < 3) return false;
  return variants(ans).some(o => { const f = deacc(translit(o)); return dlev(f, v) <= Math.max(2, Math.ceil(f.length / 2)); });
}

const GROUPS: Record<string, string[]> = {
  fr: ["qu'est-ce que", "qu'est-ce qu'", 'il y a', "s'il te plaît", "s'il vous plaît"],
  en: ['a lot of', 'in front of'],
  de: []
};
/** Satz in Bausteine zerlegen: Wörter, Satzzeichen hängen am Wort davor, feste Wortgruppen bleiben zusammen. */
export function tokens(s: string, lang: string): string[] {
  const parts = s.replace(/\s+([?!:;])/g, '$1').trim().split(/\s+/);
  const out: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    let hit = false;
    for (const g of GROUPS[lang] || []) {
      const n = g.split(' ').length;
      const sl = parts.slice(i, i + n).join(' ');
      if (sl.toLowerCase().replace(/[.,!?;:]+$/, '') === g) { out.push(sl); i += n - 1; hit = true; break; }
    }
    if (!hit) out.push(parts[i]);
  }
  return out;
}

/** Artikel entfernen (für Buchstabensalat). */
export function stripArticle(term: string, lang: string): string {
  const re = lang === 'fr' ? /^(le|la|les|un|une|des)\s+|^l'/i : /^(to|the|a|an)\s+/i;
  return term.replace(re, '').trim();
}

/* ---------- Lenient checking for the LRS mode ---------- */
export type LenientResult = 'ok' | 'spelling' | 'article' | 'no';
/** Rough sound-alike key per language: spellings that sound the same map to the same key. */
const SOUND: Record<string, [RegExp, string][]> = {
  en: [[/^sch(?=o)/g, 'sk'], [/igh/g, 'ai'], [/ei|ay/g, 'ai'], [/[ai](?=[^aeiou]e$)/g, 'ai'], [/oa/g, 'ou'], [/c(?=[ei])/g, 's'], [/ä/g, 'e'], [/dsch/g, 'j'], [/tsch|tch/g, 'ch'], [/sch/g, 'sh'], [/tion$/g, 'shn'], [/schen$|schn$/g, 'shn'], [/ph/g, 'f'], [/au|aw/g, 'o'], [/z/g, 's'], [/ck|q/g, 'k'], [/c(?=[aou]|$)/g, 'k'], [/th/g, 't'], [/wh/g, 'w'], [/(ie|ei|ee|ea|y$)/g, 'i'], [/(ou|ow|oo)/g, 'u'], [/(.)\1+/g, '$1'], [/e(?=\s|$)/g, '']],
  fr: [[/eaux?|au/g, 'o'], [/(ai|ei|er$|ez$|et$)/g, 'e'], [/qu|k/g, 'k'], [/c(?=[aou])/g, 'k'], [/ph/g, 'f'], [/(.)\1+/g, '$1'], [/[estx](?=\s|$)/g, ''], [/h/g, '']],
  de: [[/v/g, 'f'], [/(dt|d)(?=\s|$)/g, 't'], [/ie/g, 'i'], [/ck/g, 'k'], [/ph/g, 'f'], [/(.)\1+/g, '$1'], [/h(?=[^aeiou]|$)/g, '']]
};
export const soundKey = (s: string, lang: string) => (SOUND[lang] || SOUND.en).reduce((t, [re, r]) => t.replace(re, r), s);
const LART = /^(?:(der|die|das|den|dem|ein|eine|einen|le|la|les|un|une|des|the|an|a|to) |(l'))/;
const GENDER: Record<string, string> = { le: 'm', un: 'm', la: 'f', une: 'f', der: 'm', den: 'm', dem: 'm', ein: 'm', einen: 'm', die: 'f', eine: 'f', das: 'n' };
const flatL = (s: string) => deacc(translit(s)).replace(/^(le|la) (?=[aeiouh])/, "l'");
const splitArt = (s: string) => { const f = flatL(s), m = f.match(LART); return m ? { art: m[1] || m[2], word: f.slice(m[0].length) } : { art: '', word: f }; };
/** Lenient check: meaning counts. Spelling slips, missing accents, a missing article and
    sound-alike spellings are "spelling"; a different article is "article"; typing another word
    of the book ("peach" for "beach") stays wrong. */
export function checkLenient(input: string, ans: string, lang: string, others: string[] = []): LenientResult {
  if (check(input, ans) === 'ok') return 'ok';
  const B = splitArt(norm(expand(input)));
  if (!B.word) return 'no';
  const opts = variants(ans).map(splitArt);
  const own = new Set(opts.map(o => o.word));
  if (!own.has(B.word) && others.some(x => variants(x).some(y => splitArt(y).word === B.word))) return 'no';
  for (const A of opts) {
    if (A.word !== B.word) continue;
    if (A.art && B.art && A.art !== B.art && !sameGender(A.art, B.art) && GENDER[A.art] && GENDER[B.art] && GENDER[A.art] !== GENDER[B.art]) return 'article';
    return 'spelling';
  }
  const close = (a: string, b: string) => a === b || (a.length >= 3 && (dlev(a, b) <= Math.max(1, Math.floor(a.length / 4)) || dlev(soundKey(a, lang), soundKey(b, lang)) <= 1));
  for (const A of opts) {
    const aw = A.word.split(' '), bw = B.word.split(' ');
    if (aw.length >= 3) {
      // sentence: same number of words and each word the same or a spelling slip of it
      if (aw.length === bw.length && aw.every((w, i) => close(w, bw[i]) || (w.length < 3 && w === bw[i]))) return 'spelling';
      continue;
    }
    if (close(A.word, B.word)) return 'spelling';
  }
  return 'no';
}

/** Shows where a typed answer differs from the solution: segments of the solution, bad = letter missing or wrong.
    Returns null if there is nothing to mark or the answers are too different to be a slip. Hint = memory aid for
    typical mix-ups (b/d, p/q, m/n, ie/ei). */
type Marks = { segs: { t: string; bad: boolean }[]; hint?: string };
export function markDiff(typed: string, ans: string): Marks | null {
  if (check(typed, ans) === 'ok') return null;   // accepted spelling (ss for ß, other alternative ...): nothing to mark
  const alts = alternatives(ans).filter(Boolean);
  if (alts.length > 1) {   // alternatives: compare with the closest one
    const x = typed.trim().toLowerCase();
    ans = alts.reduce((best, a) => (dlev(a.toLowerCase(), x) < dlev(best.toLowerCase(), x) ? a : best));
  }
  const aw = ans.trim().split(/\s+/), tw = typed.trim().split(/\s+/);
  return aw.length >= 3 && ans.length > 12 ? markWords(tw, aw) : markChars(typed, ans);
}
/** Sentences: align word by word. Equal words stay plain, near misses are marked letter by letter, other words as a whole. */
function markWords(tw: string[], aw: string[]): Marks | null {
  const lo = (x: string) => x.toLowerCase().replace(/[.,!?;:]+$/, '');
  const close = (x: string, y: string) => dlev(lo(x), lo(y)) <= Math.max(1, Math.floor(y.length / 4));
  const n = aw.length, m = tw.length;
  const cost = (i: number, j: number) => lo(aw[i]) === lo(tw[j]) ? 0 : close(tw[j], aw[i]) ? 0.6 : 1;
  const d: number[][] = Array.from({ length: n + 1 }, (_, i) => [i, ...Array(m).fill(0)]);
  for (let j = 1; j <= m; j++) d[0][j] = j;
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost(i - 1, j - 1));
  const match: (number | null)[] = Array(n).fill(null);
  let i = n, j = m;
  while (i > 0 && j > 0) {
    if (Math.abs(d[i][j] - (d[i - 1][j - 1] + cost(i - 1, j - 1))) < 1e-9) { match[i - 1] = j - 1; i--; j--; }
    else if (Math.abs(d[i][j] - (d[i - 1][j] + 1)) < 1e-9) i--;
    else j--;
  }
  const segs: { t: string; bad: boolean }[] = [];
  let hint: string | undefined, bad = 0;
  const push = (t: string, b: boolean) => { const l = segs[segs.length - 1]; if (l && l.bad === b) l.t += t; else segs.push({ t, bad: b }); };
  aw.forEach((w, k) => {
    if (k) push(' ', false);
    const mj = match[k];
    if (mj !== null && lo(tw[mj]) === lo(w)) { push(w, false); return; }
    bad++;
    const core = w.replace(/[.,!?;:]+$/, ''), tail = w.slice(core.length);
    const c = mj !== null && close(tw[mj], w) ? markChars(lo(tw[mj]), core) : null;
    if (c) { c.segs.forEach(g => push(g.t, g.bad)); push(tail, false); hint = hint || c.hint; } else { push(core, true); push(tail, false); }
  });
  if (!bad || bad > Math.ceil(n / 2)) return null;
  return { segs, hint };
}
function markChars(typed: string, ans: string): Marks | null {
  const a = [...ans], b = [...typed.trim().toLowerCase()], al = a.map(c => c.toLowerCase());
  const n = a.length, m = b.length;
  if (!m || n > 40 || dlev(al.join(''), b.join('')) > Math.max(2, Math.floor(n / 2))) return null;
  const d: number[][] = Array.from({ length: n + 1 }, (_, i) => [i, ...Array(m).fill(0)]);
  for (let j = 1; j <= m; j++) d[0][j] = j;
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (al[i - 1] === b[j - 1] ? 0 : 1));
  const bad: boolean[] = Array(n).fill(false), pairs: string[] = [];
  let i = n, j = m;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && d[i][j] === d[i - 1][j - 1] + (al[i - 1] === b[j - 1] ? 0 : 1)) {
      if (al[i - 1] !== b[j - 1]) { bad[i - 1] = true; pairs.push([b[j - 1], al[i - 1]].sort().join('')); }
      i--; j--;
    } else if (i > 0 && d[i][j] === d[i - 1][j] + 1) { bad[i - 1] = true; i--; }   // letter missing in the typed answer
    else { if (n) bad[Math.min(i, n - 1)] = true; j--; }                          // extra letter typed
  }
  if (!bad.some(Boolean)) return null;
  const segs: { t: string; bad: boolean }[] = [];
  a.forEach((c, k) => { const last = segs[segs.length - 1]; if (last && last.bad === bad[k]) last.t += c; else segs.push({ t: c, bad: bad[k] }); });
  const x = b.join(''), y = al.join('');
  const hint = pairs.includes('bd') ? 'b und d: Bei b zeigt der Bauch nach rechts, bei d nach links.'
    : pairs.includes('pq') ? 'p und q: Bei p zeigt der Bauch nach rechts, bei q nach links.'
    : pairs.includes('mn') ? 'm hat drei Striche, n hat zwei.'
    : (/ie/.test(y) && /ei/.test(x)) || (/ei/.test(y) && /ie/.test(x)) ? 'ie oder ei? Schau genau auf die Reihenfolge der Buchstaben.' : undefined;
  return { segs, hint };
}

const OR: Record<string, string> = { en: 'or', fr: 'ou', de: 'oder' };
/** Text as it is read aloud: notes in brackets ("to enjoy … (verb + -ing)", "[sb]") and "…" placeholders are
    not spoken. Brackets inside a word ("Klassen(zimmer)-Routine") only lose the bracket characters.
    A slash between alternatives is read as "or" / "ou" / "oder" (by lang); "Schüler/in" becomes
    "Schüler oder Schülerin". Numbers like 1/2 stay. */
export function spokenText(t: string, lang?: string): string {
  const or = OR[lang || ''] || 'or';
  const s = (t || '')
    .replace(lang === 'de' ? /(\p{L}+)\/(in|innen)(?!\p{L})/gu : /$^/, '$1 ' + or + ' $1$2')
    .replace(/(\p{L}[)\].'’]?)\s*\/\s*-?(?=[(\[]?\p{L})/gu, '$1 ' + or + ' ')
    .replace(/(^|\s)[([][^)\]]*[)\]]/g, '$1')     // "(name of school)" after a space or at the start
    .replace(/[()[\]]/g, '')                        // brackets inside a word
    .replace(/…|\.{3}/g, ' ')
    .replace(/\s+,/g, ',').replace(/\s+/g, ' ').trim()
    .replace(/^[,;:\s]+|[,;:\s]+$/g, '');
  return s || (t || '').replace(/[()[\]…]/g, '').trim();
}
