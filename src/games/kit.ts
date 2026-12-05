/* Gemeinsame Bausteine für die three.js-Spiele. */
import type { Item, Lang } from '../state';

export type T3 = typeof import('three');
export interface Summary { title: string; stats: [string, string | number][]; text?: string; list?: { a: string; b: string; say?: string }[]; points: number }
/** LRS helpers for the games: calm = no error counters/percentages, readAll = read German prompts aloud,
    noTimer = no visible countdown and a slower pace, easier = fewer items and small head starts. */
export interface GameEase { calm: boolean; readAll: boolean; noTimer: boolean; easier: boolean }
export const EASE_OFF: GameEase = { calm: false, readAll: false, noTimer: false, easier: false };
export interface GameCtx { words: Item[]; lang: Lang; say: (t: string) => void; sayDe: (t: string) => void; finish: (s: Summary) => void; hud: HTMLElement; ease: GameEase }
export interface GameApi { end: () => void; dispose: () => void }

export interface Stage {
  ren: import('three').WebGLRenderer; scene: import('three').Scene; cam: import('three').PerspectiveCamera;
  vh: number; vw: number; W: number; H: number; onResize?: () => void; dispose: () => void;
}
export function makeStage(T: T3, el: HTMLElement): Stage {
  const ren = new T.WebGLRenderer({ antialias: true, alpha: true });
  ren.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  el.prepend(ren.domElement);
  const scene = new T.Scene();
  const cam = new T.PerspectiveCamera(50, 1, 0.1, 100);
  cam.position.z = 10;
  scene.add(new T.HemisphereLight(0xffffff, 0x8899cc, 0.9));
  const dl = new T.DirectionalLight(0xffffff, 0.8); dl.position.set(3, 5, 6); scene.add(dl);
  const vh = 2 * 10 * Math.tan(T.MathUtils.degToRad(25));
  const st: Stage = { ren, scene, cam, vh, vw: vh, W: 1, H: 1, dispose: () => {} };
  const size = () => { st.W = el.clientWidth || 1; st.H = el.clientHeight || 1; ren.setSize(st.W, st.H, false); cam.aspect = st.W / st.H; cam.updateProjectionMatrix(); st.vw = vh * cam.aspect; st.onResize?.(); };
  const ro = new ResizeObserver(size); ro.observe(el); size();
  st.dispose = () => {
    ro.disconnect();
    scene.traverse(o => {
      const m = o as import('three').Mesh;
      if (m.geometry) m.geometry.dispose();
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      mats.forEach(mt => { const mm = mt as import('three').MeshBasicMaterial; mm.map?.dispose(); mm.dispose(); });
    });
    ren.dispose(); ren.domElement.remove();
  };
  return st;
}

/** Text as a texture (balloons, cards, cubes, goals). Long text wraps onto two lines instead of
    shrinking until it's unreadable; the font only shrinks as far as it must. */
export function textTexture(T: T3, text: string, o: { w?: number; h?: number; bg?: string; fg?: string; font?: number; radius?: number; weight?: number } = {}) {
  const w = o.w ?? 512, h = o.h ?? 128, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d')!, maxW = w * 0.88, fs0 = o.font ?? Math.round(h * 0.42);
  const setF = (fs: number) => { x.font = `${o.weight ?? 600} ${fs}px 'Inter Variable', Inter, system-ui, sans-serif`; };
  const fits = (lines: string[], fs: number) => { setF(fs); return lines.every(l => x.measureText(l).width <= maxW) && lines.length * fs * 1.15 <= h * 0.92; };
  // balanced splits into 2 (or 3 on tall textures like cards) lines: the longer line as short as possible
  const words = text.split(/\s+/), maxLines = h > w ? 3 : 2;
  setF(fs0);
  const widest = (l: string[]) => Math.max(...l.map(t => x.measureText(t).width));
  const splits: string[][] = [];
  if (words.length > 1) {
    let best: string[] | null = null;
    for (let i = 1; i < words.length; i++) { const l = [words.slice(0, i).join(' '), words.slice(i).join(' ')]; if (!best || widest(l) < widest(best)) best = l; }
    splits.push(best!);
  }
  if (maxLines === 3 && words.length > 2) {
    let best: string[] | null = null;
    for (let i = 1; i < words.length - 1; i++) for (let j = i + 1; j < words.length; j++) {
      const l = [words.slice(0, i).join(' '), words.slice(i, j).join(' '), words.slice(j).join(' ')];
      if (!best || widest(l) < widest(best)) best = l;
    }
    splits.push(best!);
  }
  // one long word (e.g. "vertrauenswürdig"): break it with a hyphen rather than shrink it to unreadable
  if (words.length === 1 && text.length >= 10) {
    const at = text.indexOf('-') > 2 && text.indexOf('-') < text.length - 3 ? [text.indexOf('-') + 1] : [];
    let best: string[] | null = null;
    for (const i of at.length ? at : Array.from({ length: text.length - 7 }, (_, j) => j + 4)) {
      const l = [text.slice(0, i) + (text[i - 1] === '-' ? '' : '-'), text.slice(i)];
      if (!best || widest(l) < widest(best)) best = l;
    }
    if (best) splits.push(best);
  }
  let lines = [text], fs = fs0;
  while (fs > 14 && !fits(lines, fs)) {
    // wrap onto one more line as soon as the text would have to shrink below ~75 % of the wanted size
    const next = splits.find(l => l.length === lines.length + 1);
    if (next && fs < fs0 * 0.75) { lines = next; fs = Math.min(fs0, Math.floor(h * 0.92 / (lines.length * 1.15))); continue; }
    fs -= 2;
  }
  setF(fs);
  if (o.bg) {
    const r = o.radius ?? h / 2;
    x.fillStyle = o.bg; x.beginPath();
    x.moveTo(r, 0); x.lineTo(w - r, 0); x.quadraticCurveTo(w, 0, w, r); x.lineTo(w, h - r); x.quadraticCurveTo(w, h, w - r, h);
    x.lineTo(r, h); x.quadraticCurveTo(0, h, 0, h - r); x.lineTo(0, r); x.quadraticCurveTo(0, 0, r, 0); x.fill();
  }
  x.fillStyle = o.fg ?? '#11142a'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const lh = fs * 1.15;
  lines.forEach((l, i) => x.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * lh + fs * 0.04));
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Objekt unter dem Finger/Mauszeiger finden. */
export function pick(T: T3, st: Stage, e: PointerEvent, objs: import('three').Object3D[]) {
  const r = st.ren.domElement.getBoundingClientRect();
  const v = new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  const ray = new T.Raycaster(); ray.setFromCamera(v, st.cam);
  return ray.intersectObjects(objs, false)[0] || null;
}
export const vibrate = (p: number | number[]) => { try { navigator.vibrate?.(p); } catch { /* egal */ } };
/** Short shake on a HUD box after a wrong answer; the class is removed again so the box returns to normal. */
export function hudMiss(box: HTMLElement) {
  box.classList.remove('gmiss'); void box.offsetWidth; box.classList.add('gmiss');
  setTimeout(() => box.classList.remove('gmiss'), 700);
}
export const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
export function floatText(stage: HTMLElement, x: number, y: number, t: string, cls: 'ok' | 'no') {
  const d = document.createElement('div'); d.className = 'flt ' + cls; d.textContent = t;
  d.style.left = x + 'px'; d.style.top = y + 'px'; stage.appendChild(d); setTimeout(() => d.remove(), cls === 'no' ? 1900 : 1100);
}

/** Keeps the screen on while a game runs (Screen Wake Lock API). The browser drops the lock when the
    page is hidden, so it is requested again when the page becomes visible. Returns a release function.
    Without support (old browser, no HTTPS) it silently does nothing. */
export function keepAwake(): () => void {
  type Sentinel = { release: () => Promise<void> };
  const wl = (navigator as unknown as { wakeLock?: { request: (t: 'screen') => Promise<Sentinel> } }).wakeLock;
  if (!wl) return () => {};
  let lock: Sentinel | null = null, active = true;
  const grab = async () => {
    if (!active || lock || document.visibilityState !== 'visible') return;
    try {
      const l = await wl.request('screen');
      if (!active) { l.release().catch(() => {}); return; }
      lock = l;
      (l as unknown as EventTarget).addEventListener('release', () => { if (lock === l) lock = null; });
    } catch { /* denied, e.g. battery saver */ }
  };
  const onVis = () => { if (document.visibilityState === 'visible') grab(); };
  document.addEventListener('visibilitychange', onVis);
  grab();
  return () => {
    active = false; document.removeEventListener('visibilitychange', onVis);
    lock?.release().catch(() => {}); lock = null;
  };
}
