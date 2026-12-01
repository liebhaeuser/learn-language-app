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

export type CheckResult = 'ok' | 'almost' | 'no';
/** Prüft eine eingetippte Antwort: exakt, fast richtig (Akzente, Artikel, ein Tippfehler) oder falsch. */
export function check(input: string, ans: string): CheckResult {
  const v = norm(input);
  const opts = [norm(ans), ...ans.split(/\s*,\s*/).map(norm)];
  if (opts.includes(v)) return 'ok';
  const art = (s: string) => deacc(s).replace(/^(der|die|das|ein|eine|le|la|les|un|une|l'|the|an|a|to) ?/, '');
  if (opts.some(o => deacc(o) === deacc(v) || art(o) === art(v) || (o.length > 4 && lev(o, v) <= 1))) return 'almost';
  return 'no';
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
