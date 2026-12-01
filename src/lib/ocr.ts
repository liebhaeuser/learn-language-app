/* Texterkennung mit Tesseract.js: Bild aufbereiten, erkennen, Zeilen zurückgeben. */
import type { Lang } from '../state';

const TL: Record<Lang, string> = { fr: 'fra', en: 'eng' };

export async function prepImage(file: Blob): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file);
  const L = Math.max(bmp.width, bmp.height), f = L > 2200 ? 2200 / L : L < 1400 ? 1400 / L : 1;
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * f); c.height = Math.round(bmp.height * f);
  const x = c.getContext('2d')!;
  x.drawImage(bmp, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data, n = p.length / 4;
  const g = new Float32Array(n), hist = new Uint32Array(256);
  for (let i = 0, j = 0; j < n; i += 4, j++) { const v = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]; g[j] = v; hist[v | 0]++; }
  let lo = 0, hi = 255, acc = 0;
  for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc < n * 0.02) lo = v; if (acc > n * 0.98) { hi = v; break; } }
  const rng = Math.max(1, hi - lo);
  for (let i = 0, j = 0; j < n; i += 4, j++) { const v = Math.max(0, Math.min(255, (g[j] - lo) * 255 / rng)); p[i] = p[i + 1] = p[i + 2] = v; }
  x.putImageData(d, 0, 0);
  return c;
}

export interface OcrLine { words: { text: string; bbox: { x0: number; y0: number; x1: number; y1: number } }[] }

export async function recognize(img: HTMLCanvasElement, lang: Lang, onProgress: (f: number, msg: string) => void): Promise<OcrLine[]> {
  const T = await import('tesseract.js');
  let last = Date.now();
  let watchdog: ReturnType<typeof setInterval> | undefined;
  const worker = await T.createWorker([TL[lang], 'deu'], 1, {
    logger: (m: { status: string; progress: number }) => {
      last = Date.now();
      if (m.status === 'recognizing text') onProgress(m.progress, 'Text wird erkannt …');
      else onProgress(0, 'Sprachdaten werden geladen (nur beim ersten Mal) …');
    }
  });
  try {
    const stall = new Promise<never>((_, no) => { watchdog = setInterval(() => { if (Date.now() - last > 45000) no(new Error('Die Texterkennung antwortet nicht.')); }, 2000); });
    const r = await Promise.race([worker.recognize(img), stall]);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data: any = r.data;
    return data.lines && data.lines.length ? data.lines : (data.blocks || []).flatMap((b: any) => (b.paragraphs || []).flatMap((p: any) => p.lines || []));
  } finally {
    clearInterval(watchdog);
    void worker.terminate();
  }
}
