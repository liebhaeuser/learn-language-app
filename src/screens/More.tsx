import type { JSX } from 'react';
import { useData, store, backupDue } from '../state';
import { go, toast } from '../ui';
import { saveBackup } from '../lib/backup';
import { CHANGELOG, VERSION } from '../changelog';
import * as I from '../icons';

/** "Mehr": everything that is not on the tab bar. In the simple layout this is the parents' page. */
export function More() {
  const d = useData(), kid = d.settings.layout === 'kid';
  const rows: [string, string, string, () => JSX.Element, () => void][] = [
    ['setup', 'Frei üben', 'Dauer, Art und Kapitel selbst wählen', I.Learn, () => go('setup')],
    ['words', 'Vokabeln', 'Wörter ansehen, ergänzen und ändern', I.List, () => go('words')],
    ['scan', 'Vokabeln scannen', 'Aus dem Buch abfotografieren oder Datei laden', I.Plus, () => go('scan')],
    ['books', 'Bücher', 'Bücher wechseln, anlegen und löschen', I.Books, () => go('books')],
    ['settings', 'Einstellungen', 'Vorlesen, Ziele, Leichter lesen, Sicherung', I.Gear, () => go('settings')]
  ];
  return <>
    <h2>{kid ? 'Für Eltern' : 'Mehr'}</h2>
    {kid && backupDue() && <section className="card bkremind" id="bkremind"><p style={{ margin: 0 }}>{d.backup ? 'Die letzte Sicherung ist schon eine Weile her.' : 'Es gibt noch keine Sicherung.'}</p>
      <button className="btn sm" onClick={() => toast('Gespeichert: ' + saveBackup(), 3500)}>Sicherung speichern</button></section>}
    <div className="morel">{rows.map(([id, t, s, Ico, fn]) => <button key={id} className="card morerow" id={'more-' + id} onClick={fn}>
      <span className="mi"><Ico /></span><span><b>{t}</b><small>{s}</small></span></button>)}</div>
    {kid && <button className="btn ghost" onClick={() => { store.update(dd => { dd.settings.layout = 'teen'; }); go('home'); }}>Zur Ansicht für Ältere wechseln</button>}
    <p className="note"><button className="linkbtn" onClick={() => go('news')}>Was ist neu in Version {VERSION}?</button> {CHANGELOG[0].title}</p>
  </>;
}
