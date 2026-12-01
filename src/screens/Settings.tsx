import { useEffect, useState } from 'react';
import { LANGN, store, useData, type SpeakLang } from '../state';
import { toast } from '../ui';
import { autoVoice, installVoice, onSpeechChange, piperBlocker, piperIssue, piperReady, speak, warmAudio, wsVoice } from '../lib/speech';
import { audioClear } from '../lib/db';

const SAMPLE: Record<SpeakLang, string> = { fr: 'Bonjour ! Je m’appelle Léa.', en: 'Hello! Nice to meet you.', de: 'Hallo! Schön, dich kennenzulernen.' };
const LANGS: SpeakLang[] = ['fr', 'en', 'de'];

export function Settings() {
  const d = useData();
  const [, force] = useState(0);
  const [prog, setProg] = useState<Partial<Record<SpeakLang, number>>>({});
  const [size, setSize] = useState<Partial<Record<SpeakLang, number>>>({});
  useEffect(() => onSpeechChange(() => force(x => x + 1)), []);
  // Stimmen automatisch auswählen, sobald die Liste verfügbar ist
  useEffect(() => {
    LANGS.forEach(async l => {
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
      <h3>Vorlesen</h3>
      <div className="setts">
        <label><input type="checkbox" role="switch" checked={d.settings.auto} onChange={e => store.update(dd => { dd.settings.auto = e.target.checked; })} /> automatisch vorlesen</label>
        <label><input type="checkbox" role="switch" checked={d.settings.slow} onChange={e => store.update(dd => { dd.settings.slow = e.target.checked; })} /> langsam sprechen</label>
        <label><input type="checkbox" role="switch" checked={d.settings.piper} onChange={e => store.update(dd => { dd.settings.piper = e.target.checked; })} /> Piper-Stimmen verwenden</label>
      </div>
    </section>
    <section className="card">
      <h3>Piper-Stimmen</h3>
      <p className="note" style={{ marginTop: 6 }}>Natürlich klingende Stimmen, die direkt auf dem Gerät laufen – auch ohne Internet. Die passende Stimme wird automatisch gewählt. Jede Stimme wird einmal heruntergeladen, am besten im WLAN.</p>
      {blocked && <p className="warnbox" role="alert">{blocked}</p>}
      {!blocked && piperIssue && <p className="warnbox" role="status">{piperIssue}</p>}
      {LANGS.map(l => {
        const id = d.settings.voices[l], ready = piperReady(l), p = prog[l];
        const ws = wsVoice(l);
        return <div className="vrow" key={l}>
          <div><b>{LANGN[l]}</b>
            <small>{id ? 'Automatisch gewählt: ' + id : 'Stimme wird gesucht …'}</small>
            <small>{ready ? <span className="ok">Geladen – funktioniert offline</span> : ws ? 'Bis dahin: Gerätestimme „' + ws.name + '“' : 'Noch keine Stimme auf dem Gerät'}</small></div>
          <div className="acts">
            {ready ? <button className="btn ghost" onClick={() => speak(SAMPLE[l], l)}>Anhören</button>
              : <button className="btn" disabled={p !== undefined || !!blocked} onClick={() => install(l)}>{p !== undefined ? Math.round(p * 100) + ' %' : 'Laden' + (size[l] ? ' (ca. ' + size[l] + ' MB)' : '')}</button>}
          </div>
          {p !== undefined && <div className="loader"><i style={{ width: Math.round(p * 100) + '%' }} /></div>}
        </div>;
      })}
      <button className="btn ghost" style={{ marginTop: 12 }} onClick={async () => { await audioClear(); toast('Gespeicherte Aufnahmen gelöscht'); }}>Gespeicherte Aufnahmen löschen</button>
    </section>
    <section className="card">
      <h3>Spiele</h3>
      <p className="note" style={{ marginTop: 6 }}>Spiele werden mit Punkten freigeschaltet: Luftballons ab 100, Memory ab 300, Buchstabensalat ab 600, Kugel-Labyrinth ab 1000.</p>
      <button className="btn ghost" onClick={() => store.update(dd => { dd.demo = !dd.demo; })}>{d.demo ? 'Spiele-Sperre wieder einschalten' : 'Alle Spiele freischalten'}</button>
    </section>
    <p className="note">Alle Daten bleiben auf diesem Gerät. Installiere die App über das Browser-Menü („App installieren“ bzw. „Zum Home-Bildschirm“), damit sie offline funktioniert und Daten nicht vom Browser gelöscht werden.</p>
  </>;
}
