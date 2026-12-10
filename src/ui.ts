import { useSyncExternalStore } from 'react';
import { GAME_PTS_PER_DAY, SHOWN_GAMES, store, today } from './state';

/* ---------- kleine Ereignis-Hilfe ---------- */
type Fn = () => void;
function signal<T>(init: T) {
  let v = init; const subs = new Set<Fn>();
  return {
    get: () => v,
    set(n: T) { v = n; subs.forEach(f => f()); },
    use(): T { return useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => v); }
  };
}

/* ---------- Hinweis (Toast) und Rückfrage ---------- */
export interface Toast { id: number; text: string; act?: { label: string; fn: Fn } }
export const toastSig = signal<Toast | null>(null);
let toastT: ReturnType<typeof setTimeout> | undefined;
export function toast(text: string, ms = 2600, act?: Toast['act']) {
  if (act) ms = Math.max(ms, 8000);   // a toast with a button needs time to be read and used
  toastSig.set({ id: Date.now(), text, act });
  clearTimeout(toastT); toastT = setTimeout(() => toastSig.set(null), ms);
}
export interface Ask { text: string; yes: string; no: string; fn: Fn; danger: boolean; soft: boolean }
export const askSig = signal<Ask | null>(null);
/** Confirmation dialog. Deleting/resetting is shown as dangerous (red, focus on cancel). */
export const ask = (text: string, yes: string, fn: Fn, no = 'Abbrechen') => askSig.set({ text, yes, no, fn, danger: /löschen|zurücksetzen/i.test(yes), soft: /beenden/i.test(yes) });

/** A new app version is downloaded and waiting; apply() activates it and reloads. */
export const updateSig = signal<{ apply: () => void } | null>(null);

/* ---------- Punkte ---------- */
export const plusSig = signal<{ id: number; n: number } | null>(null);
export function addPoints(n: number) {
  if (!n) return;
  const before = store.get().points;
  store.update(d => { d.points += n; });
  plusSig.set({ id: Date.now() + Math.random(), n });
  const g = SHOWN_GAMES.find(g => before < g.need && store.get().points >= g.need && !store.get().demo);
  if (g) toast('Neues Spiel freigeschaltet: ' + g.n + '!', 5000, { label: 'Ansehen', fn: () => nav('games') });
}

/** Game points already counted today. */
export const gamePtsToday = () => { const d0 = store.get(); return d0.gameDay?.d === today() ? d0.gameDay.n : 0; };
/** Points from a mini game: at most GAME_PTS_PER_DAY per day count. Returns the points granted. */
export function addGamePoints(n: number): number {
  const d0 = store.get(), t = today();
  const used = d0.gameDay?.d === t ? d0.gameDay.n : 0;
  const got = Math.max(0, Math.min(n, GAME_PTS_PER_DAY - used));
  store.update(d => { d.gameDay = { d: t, n: used + got }; });
  addPoints(got);
  return got;
}

/* ---------- Navigation mit Browser-Verlauf ---------- */
export type View = 'home' | 'setup' | 'games' | 'words' | 'run' | 'result' | 'scan' | 'settings' | 'game' | 'books' | 'news' | 'more' | 'path';
export const NAV: View[] = ['home', 'setup', 'games', 'words', 'settings'];
/** Ansichten, die nach dem Neuladen wiederhergestellt werden dürfen. */
const RESTORE: View[] = [...NAV, 'books', 'news'];
export const viewSig = signal<View>('home');
/** Ein Bildschirm kann das Verlassen abfangen (z. B. laufende Lerneinheit). true = abgefangen. */
/** `to` = the screen the child wanted to open (tab, logo, gear); missing for the back button. */
let guard: ((to?: View) => boolean) | null = null;
export const setGuard = (g: ((to?: View) => boolean) | null) => { guard = g; };

export function nav(v: View, push = true) {
  viewSig.set(v);
  const h = '#' + v;
  if (location.hash !== h) { try { push ? history.pushState(null, '', h) : history.replaceState(null, '', h); } catch { /* egal */ } }
  window.scrollTo(0, 0);
}
/** Navigation über Logo/Tab: fragt vorher den Wächter. */
export function go(v: View) { if (guard && guard(v)) return; nav(v); }

export function initNav(defaultView: View, force = false) {
  window.addEventListener('popstate', () => {
    const hv = location.hash.slice(1) as View;
    const cur = viewSig.get();
    if (guard && guard()) { try { history.pushState(null, '', '#' + cur); } catch { /* egal */ } return; }
    askSig.set(null);
    const fallback: View = cur === 'game' ? 'games' : cur === 'scan' ? 'words' : 'home';
    nav(RESTORE.includes(hv) ? hv : fallback, false);
  });
  const hv = location.hash.slice(1) as View;
  nav(!force && RESTORE.includes(hv) ? hv : defaultView, false);
}

/** Parents area: unlocked by tapping the version number in the settings 10 times in a row (at most 1.5 s
    between taps). Kept in memory only, so it locks again when the app is reloaded or reopened. */
const parentSig = signal(false);
export const isParent = () => parentSig.get();
export const useParent = () => parentSig.use();
export const setParent = (v: boolean) => parentSig.set(v);
let taps = 0, lastTap = 0;
export function versionTap() {
  const now = Date.now();
  taps = now - lastTap < 1500 ? taps + 1 : 1; lastTap = now;
  if (taps >= 10 && !parentSig.get()) { taps = 0; parentSig.set(true); toast('Elternbereich freigeschaltet'); }
}

/** Parents-only actions run only while the parents area is unlocked. */
export function parentGate(fn: Fn) {
  if (parentSig.get()) { fn(); return; }
  toast('Das ist nur für Eltern.');
  /* Multiplication task, disabled for now (parents unlock via the version number instead):
  const a = 120 + Math.floor(Math.random() * 80), b = 13 + Math.floor(Math.random() * 7);
  const r = window.prompt('Nur für Eltern: Wie viel ist ' + a + ' × ' + b + '?');
  if (r === null) return;
  if (Number(r.trim()) === a * b) fn(); else toast('Leider falsch.');
  */
}
