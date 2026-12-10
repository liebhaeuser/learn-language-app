import { Component, type ReactNode } from 'react';
import { saveBackup } from '../lib/backup';

/** Last resort: instead of a white screen the child sees a calm message and can save the data or restart. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { err: boolean; saved: string }> {
  state = { err: false, saved: '' };
  static getDerivedStateFromError() { return { err: true }; }
  componentDidCatch(e: unknown) { console.error(e); }
  render() {
    if (!this.state.err) return this.props.children;
    return <main style={{ maxWidth: 520, margin: '0 auto', padding: 20 }}>
      <section className="card">
        <h2>Hoppla, da ist etwas schiefgegangen</h2>
        <p>Deine Vokabeln und Punkte sind nicht weg. Lade die App neu. Hilft das nicht, drück „Lauf verwerfen“. Dann beginnt die Einheit neu, alles andere bleibt.</p>
        <div className="acts">
          <button className="btn" onClick={() => location.reload()}>App neu laden</button>
          <button className="btn ghost" onClick={() => { try { localStorage.removeItem('vokabel-run'); } catch { /* egal */ } location.reload(); }}>Lauf verwerfen</button>
          <button className="btn ghost" onClick={() => { try { this.setState({ saved: saveBackup() }); } catch { /* egal */ } }}>Sicherung speichern</button>
        </div>
        {this.state.saved && <p className="note">Gespeichert: {this.state.saved}</p>}
      </section>
    </main>;
  }
}
