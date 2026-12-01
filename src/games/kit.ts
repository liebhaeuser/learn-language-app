/* Gemeinsame Bausteine für die three.js-Spiele. */
import type { Item, Lang } from '../state';

export type T3 = typeof import('three');
export interface Summary { title: string; stats: [string, string | number][]; text?: string; list?: { a: string; b: string; say?: string }[]; points: number }
export interface GameCtx { words: Item[]; lang: Lang; say: (t: string) => void; finish: (s: Summary) => void; hud: HTMLElement }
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

/** Text als Textur (für Ballons, Karten, Würfel, Ziele). */
export function textTexture(T: T3, text: string, o: { w?: number; h?: number; bg?: string; fg?: string; font?: number; radius?: number; weight?: number } = {}) {
  const w = o.w ?? 512, h = o.h ?? 128, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d')!;
  let fs = o.font ?? Math.round(h * 0.42);
  x.font = `${o.weight ?? 600} ${fs}px 'Inter Variable', Inter, system-ui, sans-serif`;
  while (x.measureText(text).width > w * 0.88 && fs > 14) { fs -= 2; x.font = `${o.weight ?? 600} ${fs}px 'Inter Variable', Inter, system-ui, sans-serif`; }
  if (o.bg) {
    const r = o.radius ?? h / 2;
    x.fillStyle = o.bg; x.beginPath();
    x.moveTo(r, 0); x.lineTo(w - r, 0); x.quadraticCurveTo(w, 0, w, r); x.lineTo(w, h - r); x.quadraticCurveTo(w, h, w - r, h);
    x.lineTo(r, h); x.quadraticCurveTo(0, h, 0, h - r); x.lineTo(0, r); x.quadraticCurveTo(0, 0, r, 0); x.fill();
  }
  x.fillStyle = o.fg ?? '#11142a'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, w / 2, h / 2 + fs * 0.04);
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
export const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
export function floatText(stage: HTMLElement, x: number, y: number, t: string, cls: 'ok' | 'no') {
  const d = document.createElement('div'); d.className = 'flt ' + cls; d.textContent = t;
  d.style.left = x + 'px'; d.style.top = y + 'px'; stage.appendChild(d); setTimeout(() => d.remove(), 1100);
}
