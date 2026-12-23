import { useEffect, useState } from 'react';
import { sayMode } from './Run';
import { GAMES, GOAL_DEFAULT, LANGN, LRS_OFF, store, useData, type Lrs, type SpeakLang, type SayAnswer } from '../state';
import { ask, go, nav, parentGate, setParent, toast, useParent, versionTap } from '../ui';
import { VERSION } from '../changelog';
import { autoVoice, installVoice, onSpeechChange, piperBlocker, piperIssue, piperReady, speak, warmAudio, wsVoice } from '../lib/speech';
import { audioClear } from '../lib/db';
import { COPIES, hasCopy, readBackup, replaceAll, saveBackup, saveCopy } from '../lib/backup';

const SAMPLE: Record<SpeakLang, string> = { fr: 'Bonjour ! Je m’appelle Léa.', en: 'Hello! Nice to meet you.', de: 'Hallo! Schön, dich kennenzulernen.' };
const LANGS: SpeakLang[] = ['fr', 'en', 'de'];

const SAY: [SayAnswer, string][] = [['always', 'Immer'], ['wrong', 'Nur bei Fehlern'], ['off', 'Aus']];

export function Settings() {
  const d = useData();
  const [, force] = useState(0);
  const parent = useParent();
  const [prog, setProg] = useState<Partial<Record<SpeakLang, number>>>({});
  const [size, setSize] = useState<Partial<Record<SpeakLang, number>>>({});
  useEffect(() => onSpeechChange(() => force(x => x + 1)), []);
  // Stimmen automatisch auswählen, sobald die Liste verfügbar ist
  useEffect(() => {
    LANGS.forEach(async l => {
      if (piperReady(l)) return;   // already installed: no need to ask the network for the voice list
      const a = await autoVoice(l);
      if (!a) return;
      setSize(s => ({ ...s, [l]: a.mb }));
      if (!store.get().settings.voices[l]) store.update(dd => { dd.settings.voices[l] = a.id; });
    });
  }, []);

  const blocked = piperBlocker();
  const install = async (l: SpeakLang) => {
    setProg(p => ({ ...p, [l]: 0 }));
    try {
      await installVoice(l, f => setProg(p => ({ ...p, [l]: f })));
      toast('Stimme für ' + LANGN[l] + ' geladen');
      const texts = d.books.filter(b => b.lang === l).flatMap(b => b.chapters.flatMap(c => c.items.map(i => i.term)));
      void warmAudio(texts, l);
    } catch (e) {
      toast('Laden fehlgeschlagen: ' + ((e as Error).message || 'unbekannter Fehler'), 5000);
    } finally { setProg(p => { const n = { ...p }; delete n[l]; return n; }); }
  };

  return <>
    <h2>Einstellungen</h2>
    <section className="card">
      <h3>Ansicht</h3>
      <p className="note" style={{ marginTop: 6 }}>Einfach: Der Start besteht aus drei großen Kacheln. Kompakt: Heute dran, Pfad, Spiele, Vokabeln und Mehr.</p>
      <div className="chips" role="group" aria-label="Ansicht">{([['kid', 'Einfach'], ['teen', 'Kompakt']] as const).map(([v, t]) => <button key={v} className="chip" id={'layout-' + v} aria-pressed={(d.settings.layout || 'teen') === v} onClick={() => store.update(dd => { dd.settings.layout = v; })}>{t}</button>)}</div>
    </section>
    <section className="card">
      <h3>Vorlesen</h3>
      <div className="setts">
        <label><input type="checkbox" role="switch" checked={d.settings.auto} onChange={e => store.update(dd => { dd.settings.auto = e.target.checked; })} /> automatisch vorlesen</label>
        <label><input type="checkbox" role="switch" checked={d.settings.slow} onChange={e => store.update(dd => { dd.settings.slow = e.target.checked; })} /> langsam sprechen</label>
      </div>
      <p className="note" style={{ marginTop: 10 }}>Lösung nach der Antwort vorlesen:</p>
      <div className="chips" role="group" aria-label="Lösung nach der Antwort vorlesen">{SAY.map(([v, t]) => <button key={v} className="chip" aria-pressed={sayMode() === v} onClick={() => store.update(dd => { dd.settings.sayAnswer = v; })}>{t}</button>)}</div>
    </section>
    <section className="card">
      <h3>Tagesziel</h3>
      <p className="note" style={{ marginTop: 6 }}>Wie viele verschiedene Wörter möchtest du pro Tag richtig beantworten? Das Ziel gibt keine Punkte und kostet nichts, wenn du es einmal nicht schaffst.</p>
      <div className="chips">{[5, 10, 20].map(n => <button key={n} className="chip" aria-pressed={(d.settings.goal || GOAL_DEFAULT) === n} onClick={() => store.update(dd => { dd.settings.goal = n; })}>{n} Wörter</button>)}</div>
    </section>
    <section className="card">
      <h3>Bessere Stimmen (auch ohne Internet)</h3>
      <p className="note" style={{ marginTop: 6 }}>Diese Stimmen klingen natürlicher als die Gerätestimme. Jede Sprache wird einmal geladen (am besten im WLAN) und funktioniert danach offline.</p>
      <div className="setts"><label><input type="checkbox" role="switch" checked={d.settings.piper} onChange={e => store.update(dd => { dd.settings.piper = e.target.checked; })} /> bessere Stimmen verwenden</label></div>
      {blocked && <p className="warnbox" role="alert">{blocked}</p>}
      {!blocked && piperIssue && <p className="warnbox" role="status">{piperIssue}</p>}
      {LANGS.map(l => {
        const id = d.settings.voices[l], ready = piperReady(l), p = prog[l];
        const ws = wsVoice(l);
        return <div className="vrow" key={l}>
          <div><b>{LANGN[l]}</b>
            {l === 'de' && <small>für deutsche Wörter (optional)</small>}
            {!ready && size[l] ? <small>Download ca. {size[l]} MB</small> : null}
            <small>{ready ? <span className="ok">Geladen – funktioniert offline</span> : ws ? 'Bis dahin: Gerätestimme „' + ws.name + '“' : 'Noch keine Stimme auf dem Gerät'}</small></div>
          <div className="acts">
            {ready ? <button className="btn ghost" onClick={() => speak(SAMPLE[l], l)}>Anhören</button>
              : <button className="btn" disabled={p !== undefined || !!blocked} onClick={() => install(l)}>{p !== undefined ? Math.round(p * 100) + ' %' : 'Laden'}</button>}
          </div>
          {p !== undefined && <div className="loader"><i style={{ width: Math.round(p * 100) + '%' }} /></div>}
        </div>;
      })}
      <button className="btn ghost" style={{ marginTop: 12 }} onClick={async () => { await audioClear(); toast('Vorlese-Speicher geleert'); }}>Vorlese-Speicher leeren</button>
    </section>
    <LrsCard />
    <section className="card">
      <h3>Spiele</h3>
      <p className="note" style={{ marginTop: 6 }}>Spiele werden mit Punkten freigeschaltet: {GAMES.map(g => g.n + ' ab ' + g.need).join(', ')}.</p>
      {(d.demo || parent) && <button className="btn ghost" onClick={() => d.demo ? store.update(dd => { dd.demo = false; }) : parentGate(() => store.update(dd => { dd.demo = true; }))}>{d.demo ? 'Spiele-Sperre wieder einschalten' : 'Für Eltern: alle Spiele freischalten'}</button>}
    </section>
    {parent && <section className="card" id="parents">
      <h3>Elternbereich</h3>
      <p className="note" style={{ marginTop: 6 }}>Freigeschaltet bis die App neu geöffnet wird. Hier und unter „Leichter lesen &amp; schreiben“ kannst du jetzt die Einstellungen für Eltern ändern.</p>
      <button className="btn ghost" onClick={() => setParent(false)}>Elternbereich wieder sperren</button>
    </section>}
    <BackupCard />
    <section className="card">
      <h3>Alles zurücksetzen</h3>
      <p className="note" style={{ marginTop: 6 }}>Löscht alle Bücher, Vokabeln, Punkte und Einstellungen auf diesem Gerät. Das lässt sich nicht rückgängig machen.</p>
      <button className="btn ghost danger" onClick={() => ask('Wirklich alles zurücksetzen? Alle Bücher, Vokabeln, Punkte und Einstellungen gehen verloren.', 'Zurücksetzen', () => void store.reset().then(done => { if (!done) { toast('Die Sicherheitskopie ging nicht – darum bleibt alles unverändert. Speicher auf dem Gerät freigeben und nochmal versuchen.', 8000); return; } nav('home'); toast('Zurückgesetzt'); }))}>Alles zurücksetzen …</button>
    </section>
    <p className="note"><span id="ver" onClick={versionTap}>Version {VERSION}</span> · <button className="linkbtn" onClick={() => go('news')}>Was ist neu?</button></p>
    <p className="note">Alle Daten bleiben auf diesem Gerät. Lege die App auf den Home-Bildschirm („App installieren“ im Browser-Menü), dann geht sie auch offline und nichts wird gelöscht.</p>
  </>;
}

/* "Leichter lesen & schreiben": reading/listening helpers are set by the child; the grading
   helpers change how answers are scored and need the parents gate unless they allowed it. */
function LrsCard() {
  const d = useData(), L = d.settings.lrs;
  const set = (p: Partial<Lrs>) => store.update(dd => { dd.settings.lrs = { ...dd.settings.lrs, ...p }; });
  const parent = useParent();
  const grading = (fn: () => void) => (L.kidMayGrade ? fn() : parentGate(fn));
  const sw = (k: keyof Lrs, label: string, onChange?: (v: boolean) => void, locked = false) =>
    <label><input type="checkbox" role="switch" checked={!!L[k]} disabled={locked} onChange={e => (onChange ? onChange(e.target.checked) : set({ [k]: e.target.checked } as Partial<Lrs>))} /> {label}</label>;
  return <section className="card" id="lrs">
    <h3>Leichter lesen &amp; schreiben</h3>
    <p className="note" style={{ marginTop: 6 }}>Mehr Vorlesen, kein Zeitdruck, ruhigere Darstellung. Auf Wunsch zählt die Bedeutung mehr als die Rechtschreibung.</p>
    <p className="note small">Empfohlen bei Lese-Rechtschreib-Schwäche (LRS/Legasthenie).</p>
    <div className="setts">{sw('on', 'einschalten', v => set(v
      ? { on: true, hideTimer: true, readAll: true, readable: true, noPercent: true }
      : { ...LRS_OFF, kidMayGrade: L.kidMayGrade }))}</div>
    {L.on && <>
      <h4>Lesen &amp; Hören</h4>
      <div className="setts">
        {sw('readAll', 'alles vorlesen (Fragen, Aufgaben und Lösung; lange auf eine Antwort drücken liest sie vor)')}
        {sw('hideTimer', 'Uhr ausblenden')}
        {sw('readable', 'größere Abstände beim Lesen')}
        {sw('noPercent', 'Ergebnis ohne Prozent')}
      </div>
      <h4>Bewertung</h4>
      <p className="note">Beim Eintippen zählen lautähnliche Schreibweisen, fehlende Akzente und kleine Tippfehler als richtig, mit vollen Punkten. Die richtige Schreibweise wird gezeigt und vorgelesen. Ein falscher Artikel bleibt ein Fehler.</p>
      <div className="setts">
        {sw('lenient', 'Bedeutung zählt mehr als Rechtschreibung' + (L.kidMayGrade ? '' : ' (Eltern)'), v => grading(() => set({ lenient: v, meaning: v })), !L.kidMayGrade && !parent)}
        {parent && sw('kidMayGrade', 'Kind darf die Bewertung selbst umschalten (ab ca. 14)', v => parentGate(() => set({ kidMayGrade: v })))}
      </div>
    </>}
  </section>;
}

/* Backup file: the only protection against a lost phone or cleared browser data. */
function BackupCard() {
  const d = useData();
  const [kept, setKept] = useState<boolean | null>(null);
  useEffect(() => { navigator.storage?.persisted?.().then(setKept).catch(() => setKept(null)); }, []);
  const [copies, setCopies] = useState<typeof COPIES[number][]>([]);
  useEffect(() => { void Promise.all(COPIES.map(c => hasCopy(c[0]))).then(has => setCopies(COPIES.filter((_, i) => has[i]))); }, []);
  const full = 'Die Sicherheitskopie ging nicht – darum bleibt alles unverändert. Speicher auf dem Gerät freigeben und nochmal versuchen.';
  const load = async (f: File | undefined) => {
    if (!f) return;
    try {
      const data = await readBackup(f);
      ask('Sicherung laden? Alle Bücher, Vokabeln, Punkte und Einstellungen auf diesem Gerät werden durch die Sicherung ersetzt.', 'Laden', () => void replaceAll(data).then(done => { if (!done) { toast(full, 8000); return; } nav('home'); toast('Sicherung geladen'); }));
    } catch (e) { toast((e as Error).message, 4500); }
  };
  return <section className="card" id="backup">
    <h3>Sicherung</h3>
    <p className="note" style={{ marginTop: 6 }}>Alle Daten liegen nur auf diesem Gerät. Speichere ab und zu eine Sicherungsdatei, damit nichts verloren geht, wenn das Handy kaputtgeht oder der Browser aufräumt. Aufnahmen sind nicht enthalten.</p>
    <p className="note">{d.backup ? 'Letzte Sicherung: ' + d.backup.split('-').reverse().join('.') : 'Noch keine Sicherung gespeichert.'}{kept === false ? ' Der Browser kann die Daten bei Platzmangel löschen.' : kept ? ' Der Browser schützt die Daten vor automatischem Löschen.' : ''}</p>
    <div className="acts">
      <button className="btn ghost" id="backupSave" onClick={() => toast('Gespeichert: ' + saveBackup(), 3500)}>Sicherung speichern</button>
      <label className="btn ghost" style={{ cursor: 'pointer' }}>Sicherung laden …<input id="backupLoad" type="file" accept="application/json,.json" hidden onChange={e => { void load(e.target.files?.[0]); e.target.value = ''; }} /></label>
      {copies.map(([key, label]) => <button key={key} className="btn ghost sm" id={'copy-' + key} onClick={() => void saveCopy(key).then(n => toast('Gespeichert: ' + n, 3500), () => toast('Die Kopie konnte nicht gelesen werden.'))}>{label} speichern</button>)}
    </div>
  </section>;
}
