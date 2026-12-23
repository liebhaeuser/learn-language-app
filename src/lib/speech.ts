/* Sprachausgabe: Piper (neuronale Stimmen, lokal im Browser) mit automatischer Stimmwahl,
   Aufnahmen werden je Text gespeichert. Reserve: die Sprachausgabe des Geräts (Web Speech API). */
import { AUDIO_MAX, audioCount, audioGet, audioPut } from './db';
import { store, type SpeakLang } from '../state';
import { spokenText } from './text';

/* ---------- Web Speech (Reserve) ---------- */
const WS_LANG: Record<SpeakLang, string> = { fr: 'fr-FR', en: 'en-GB', de: 'de-DE' };
let wsVoices: SpeechSynthesisVoice[] = [];
const listeners = new Set<() => void>();
export const onSpeechChange = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
const changed = () => listeners.forEach(f => f());
const nl = (s: string) => (s || '').toLowerCase().replace('_', '-');
const ODD = /\b(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|bad news|bells|boing|bubbles|cellos|jester|organ|superstar|trinoids|whisper|wobble|zarvox|albert|fred|junior|kathy|ralph)\b/i;
function loadWs() { try { wsVoices = window.speechSynthesis ? speechSynthesis.getVoices() || [] : []; } catch { wsVoices = []; } changed(); }
export function wsVoice(l: SpeakLang): SpeechSynthesisVoice | null {
  const c = nl(WS_LANG[l]);
  const sc = (v: SpeechSynthesisVoice) => (nl(v.lang) === c ? 4 : 0) + (/premium|enhanced|natural|neural|online/i.test(v.name) ? 3 : 0) + (/google|microsoft/i.test(v.name) ? 2 : 0) + (v.localService ? 1 : 0) - (ODD.test(v.name) ? 10 : 0);
  return wsVoices.filter(v => nl(v.lang).startsWith(l)).sort((a, b) => sc(b) - sc(a))[0] || null;
}
export const wsKnown = () => wsVoices.length > 0;

/* ---------- Piper ---------- */
type PiperMod = typeof import('@mintplex-labs/piper-tts-web');
let modP: Promise<PiperMod> | null = null;
const piper = () => (modP ??= import('@mintplex-labs/piper-tts-web'));
const ready = new Set<string>();           // heruntergeladene Stimmen
export const piperReady = (l: SpeakLang) => { const id = store.get().settings.voices[l]; return !!id && ready.has(id); };

/* Die Bibliothek hält genau eine Sitzung (ein geladenes Modell). Sie wechselt das Modell beim
   Stimmwechsel nicht selbst und bleibt nach einem Fehler hängen – darum verwalten wir das hier:
   Sitzung je Stimme neu anlegen und alle Aufrufe nacheinander ausführen. */
type Session = Awaited<ReturnType<PiperMod['TtsSession']['create']>>;
let sess: { id: string; p: Promise<Session> } | null = null;
let pchain: Promise<unknown> = Promise.resolve();
const serial = <T,>(f: () => Promise<T>): Promise<T> => { const r = pchain.then(f, f); pchain = r.catch(() => undefined); return r; };
/* Die Bibliothek kann hängen (Fehler im Aussprache-Modul werden nicht weitergegeben).
   Darum ein Zeitlimit: danach Sitzung verwerfen und auf die Gerätestimme ausweichen. */
const PREDICT_MS = 20000;
let slowNote = false;
function resetPiper() { sess = null; pchain = Promise.resolve(); void piper().then(m => { m.TtsSession._instance = null; }); }
function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((res, rej) => {
    const t = setTimeout(() => {
      resetPiper();
      if (!slowNote) { slowNote = true; piperIssue = 'Piper hat zu lange gebraucht – es spricht vorerst die Gerätestimme. Tipp für Vanadium: im ⋮-Menü „JavaScript JIT“ für diese Seite erlauben, das macht Piper deutlich schneller.'; changed(); }
      rej(new Error('Zeitüberschreitung'));
    }, ms);
    p.then(v => { clearTimeout(t); res(v); }, e => { clearTimeout(t); rej(e); });
  });
}
/** Letztes Problem mit Piper (für einen Hinweis in den Einstellungen). */
export let piperIssue = '';
/* Aussprache-Regeln (eSpeak), die die Bibliothek erst beim ersten Sprechen lädt – vorab holen. */
const PHON_BASE = 'https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize';
async function prefetchPhonemizer() {
  await Promise.all(['.wasm', '.data'].map(async ext => { const r = await fetch(PHON_BASE + ext); if (!r.ok) throw new Error('Aussprache-Daten nicht ladbar (' + r.status + ')'); await r.arrayBuffer(); }));
}
async function session(id: string, onProgress?: (f: number) => void): Promise<Session> {
  if (sess?.id === id) return sess.p;
  const m = await piper();
  m.TtsSession._instance = null;
  const p = m.TtsSession.create({
    voiceId: id,
    progress: pr => onProgress?.(pr.total ? pr.loaded / pr.total : 0),
    logger: t => console.debug('[piper]', t)
  });
  sess = { id, p };
  p.catch(() => { if (sess?.p === p) { sess = null; m.TtsSession._instance = null; } });
  return p;
}

/* Bevorzugte Stimmen je Sprache (natürlich klingend, mittlere Größe); danach entscheidet die Bewertung. */
const PREF: Record<SpeakLang, string[]> = {
  fr: ['fr_FR-siwis-medium', 'fr_FR-tom-medium', 'fr_FR-upmc-medium', 'fr_FR-gilles-low'],
  en: ['en_GB-alba-medium', 'en_GB-jenny_dioco-medium', 'en_GB-cori-medium', 'en_GB-northern_english_male-medium', 'en_US-hfc_female-medium', 'en_US-amy-medium'],
  de: ['de_DE-thorsten-medium', 'de_DE-kerstin-low', 'de_DE-eva_k-x_low']
};
const REGION: Record<SpeakLang, string> = { fr: 'FR', en: 'GB', de: 'DE' };
const QUAL: Record<string, number> = { medium: 3, high: 2, low: 1, x_low: 0 };
interface PVoice { key: string; quality?: string; num_speakers?: number; language?: { family?: string; region?: string }; files?: Record<string, { size_bytes?: number }> }

async function voiceList(): Promise<PVoice[]> {
  const m = await piper();
  const v: unknown = await m.voices();
  return (Array.isArray(v) ? v : Object.values(v || {})) as PVoice[];
}
/** Wählt automatisch die passendste Piper-Stimme für eine Sprache. */
export async function autoVoice(l: SpeakLang): Promise<{ id: string; mb: number } | null> {
  let list: PVoice[] = [];
  try { list = await voiceList(); } catch { /* offline: Liste nicht verfügbar */ }
  const fam = (v: PVoice) => v.language?.family || v.key.slice(0, 2);
  const reg = (v: PVoice) => v.language?.region || (v.key.split('-')[0].split('_')[1] || '');
  const cand = list.filter(v => fam(v) === l);
  const score = (v: PVoice) => { const i = PREF[l].indexOf(v.key); return (i >= 0 ? 100 - i * 8 : 0) + (reg(v) === REGION[l] ? 20 : 0) + (QUAL[v.quality || ''] ?? 0) * 4 + (v.num_speakers === 1 ? 2 : 0); };
  cand.sort((a, b) => score(b) - score(a));
  const best = cand[0];
  if (!best) return PREF[l][0] ? { id: PREF[l][0], mb: 60 } : null;
  const bytes = Object.entries(best.files || {}).filter(([k]) => k.endsWith('.onnx')).reduce((s, [, f]) => s + (f.size_bytes || 0), 0);
  return { id: best.key, mb: bytes ? Math.round(bytes / 1e6) : 60 };
}
export async function refreshReady() {
  try { const m = await piper(); const s: unknown = await m.stored(); ready.clear(); (Array.isArray(s) ? s : []).forEach((id: string) => ready.add(id)); } catch { /* egal */ }
  changed();
}
/** Warum Piper-Stimmen hier nicht geladen werden können (null = alles in Ordnung). */
export function piperBlocker(): string | null {
  if (!window.isSecureContext) return 'Stimmen lassen sich nur über eine sichere Verbindung (https://) laden. Öffne die App über die GitHub-Pages-Adresse oder starte am Mac „pnpm dev:https“.';
  if (typeof WebAssembly === 'undefined') return 'WebAssembly ist in diesem Browser ausgeschaltet. In Vanadium: ⋮-Menü → Website-Einstellungen → „JavaScript JIT“ erlauben und die Seite neu laden.';
  if (!navigator.storage?.getDirectory) return 'Dieser Browser unterstützt den nötigen Speicher für Stimmen (OPFS) nicht.';
  return null;
}
/** Stimme automatisch wählen (falls noch keine gewählt) und herunterladen. */
export async function installVoice(l: SpeakLang, onProgress: (f: number) => void): Promise<string> {
  const why = piperBlocker(); if (why) throw new Error(why);
  let id = store.get().settings.voices[l];
  if (!id) { const a = await autoVoice(l); if (!a) throw new Error('Keine Stimme für diese Sprache gefunden.'); id = a.id; store.update(d => { d.settings.voices[l] = a.id; }); }
  // Lädt Modell + Konfiguration (wird im OPFS gespeichert) und startet das Modell einmal –
  // erst wenn das klappt, gilt die Stimme als bereit.
  const voiceId = id;
  await serial(() => session(voiceId, f => onProgress(f * 0.9)));
  await prefetchPhonemizer(); onProgress(1);
  piperIssue = ''; slowNote = false;
  ready.add(id); changed();
  return id;
}
async function piperWav(raw: string, l: SpeakLang): Promise<Blob | null> {
  const text = spokenText(raw, l);
  const id = store.get().settings.voices[l];
  if (!store.get().settings.piper || !id || !ready.has(id)) return null;
  const key = id + '|' + text;
  const cached = await audioGet(key);
  if (cached) return cached;
  const t0 = performance.now();
  const wav = await withTimeout(serial(async () => (await session(id)).predict(text)), (wsVoice(l) ? PREDICT_MS : 120000) + text.length * 150);
  console.debug('[piper]', Math.round(performance.now() - t0), 'ms für', JSON.stringify(text));
  void audioPut(key, wav);
  return wav;
}
/** Aufnahmen im Hintergrund vorab erzeugen, damit das Abspielen beim Lernen sofort geht. */
let warmGen = 0, speaking = 0;
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
export async function warmAudio(texts: string[], l: SpeakLang) {
  if (!piperReady(l)) return;
  const gen = ++warmGen;
  // only into free room: a full cache would delete what was just generated (see audioTrim in db.ts)
  texts = texts.slice(0, Math.max(0, AUDIO_MAX - 100 - await audioCount()));
  for (const t of texts) {
    // Vorrang für das, was gerade angehört werden soll; Pausen halten die Oberfläche bedienbar
    do { await sleep(300); } while (speaking && gen === warmGen);
    if (gen !== warmGen) return;
    const t0 = performance.now();
    try { await piperWav(t, l); } catch { return; }
    // Zu langsam (z. B. WebAssembly ohne JIT): nicht vorab erzeugen, nur bei Bedarf
    if (performance.now() - t0 > 2500) { console.debug('[piper] Vorab-Erzeugen abgebrochen (zu langsam)'); return; }
  }
}

/* ---------- Abspielen ---------- */
export const hasVoice = (l: SpeakLang) => piperReady(l) || !!wsVoice(l);
/** true, wenn sicher keine Stimme verfügbar ist (dann z. B. „Hören“ ausblenden). */
export const noVoice = (l: SpeakLang) => !piperReady(l) && (!('speechSynthesis' in window) || (wsKnown() && !wsVoice(l)));

let current: { stop: () => void } | null = null;
let chain: Promise<void> = Promise.resolve();
let lastSaid = '';
export const getLastSaid = () => lastSaid;
const warned = new Set<string>();
/** Counts interrupting speak() calls: an older request that is still being generated must not play afterwards. */
let sayGen = 0;

function play(raw: string, l: SpeakLang, slow: boolean, gen: number): Promise<void> {
  const text = spokenText(raw, l);
  return new Promise<void>(res => {
    let done = false;
    const fin = () => { if (!done) { done = true; res(); } };
    (async () => {
      if (gen !== sayGen) return fin();
      const set = store.get().settings;
      const rate = slow ? (set.slow ? 0.55 : 0.68) : (set.slow ? 0.8 : 1);
      let blob: Blob | null = null;
      speaking++;
      try { blob = await piperWav(text, l); } catch { blob = null; } finally { speaking--; }
      if (gen !== sayGen) return fin();
      if (blob) {
        const a = new Audio(URL.createObjectURL(blob));
        a.playbackRate = rate;
        (a as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = true;
        a.onended = a.onerror = () => { URL.revokeObjectURL(a.src); fin(); };
        current = { stop: () => { a.pause(); URL.revokeObjectURL(a.src); fin(); } };
        a.play().catch(fin);
        return;
      }
      const s = window.speechSynthesis;
      if (!s) return fin();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = WS_LANG[l]; u.rate = rate * 0.95;
      if (!wsVoices.length) loadWs();
      const v = wsVoice(l);
      if (v) u.voice = v;
      else if (wsVoices.length && !warned.has(l)) { warned.add(l); listeners.forEach(f => f()); }
      u.onend = fin; u.onerror = fin;
      setTimeout(fin, 1500 + text.length * 110 * (slow ? 1.6 : 1));
      current = { stop: () => { s.cancel(); fin(); } };
      s.speak(u);
    })().catch(fin);
  });
}
/** Spricht einen Text. queue: hinten anstellen statt Laufendes abzubrechen. Promise endet, wenn fertig gesprochen. */
export function speak(text: string, l: SpeakLang, o: { slow?: boolean; queue?: boolean } = {}): Promise<void> {
  if (!text) return Promise.resolve();
  lastSaid = text;
  if (!o.queue) {
    current?.stop(); current = null;
    try { window.speechSynthesis?.cancel(); } catch { /* egal */ }
    chain = play(text, l, !!o.slow, ++sayGen);
  } else { const gen = sayGen; chain = chain.then(() => play(text, l, !!o.slow, gen)); }
  return chain;
}
export function initSpeech() {
  loadWs();
  try { window.speechSynthesis?.addEventListener('voiceschanged', loadWs); } catch { /* egal */ }
  void refreshReady();
}
