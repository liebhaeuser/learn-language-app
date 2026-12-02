import { useEffect } from 'react';
import { CHANGELOG, VERSION } from '../changelog';
import { store } from '../state';
import { go } from '../ui';

const fmt = (d: string) => d.split('-').reverse().join('.');

export function News() {
  useEffect(() => { if (store.get().seen !== VERSION) store.update(d => { d.seen = VERSION; }); }, []);
  return <>
    <h2>Was ist neu?</h2>
    <p className="note">Du hast Version {VERSION}.</p>
    {CHANGELOG.map(r => <section key={r.v} className="card news" id={'v' + r.v}>
      <div className="hardh"><h3>{r.title}</h3><span className="badge calm">{r.v}</span></div>
      <p className="note small" style={{ margin: '2px 0 8px' }}>{fmt(r.date)}</p>
      <ul>{r.items.map((t, i) => <li key={i}>{t}</li>)}</ul>
    </section>)}
    <button className="btn ghost" onClick={() => go('settings')}>Zurück zu den Einstellungen</button>
  </>;
}
