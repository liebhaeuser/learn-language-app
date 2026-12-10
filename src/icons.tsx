import type { JSX } from 'react';
const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
export const Spk = () => <svg viewBox="0 0 24 24" {...S} strokeWidth={2.2}><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" /><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /></svg>;
export const X = () => <svg viewBox="0 0 24 24" {...S} strokeWidth={2.4}><path d="M6 6l12 12M18 6L6 18" /></svg>;
export const Home = () => <svg viewBox="0 0 24 24" {...S}><path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" /></svg>;
export const Learn = () => <svg viewBox="0 0 24 24" {...S}><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9 2h6" /></svg>;
export const Trophy = () => <svg viewBox="0 0 24 24" {...S}><path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M9 17h6" /></svg>;
export const List = () => <svg viewBox="0 0 24 24" {...S}><rect x="4" y="3" width="16" height="18" rx="3" /><path d="M8 8h8M8 12h8M8 16h5" /></svg>;
export const Books = () => <svg viewBox="0 0 24 24" {...S}><path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H10v18H5.5A1.5 1.5 0 0 1 4 19.5zM10 3h4v18h-4zM14.5 4.2l3.6-1 2.9 17-3.6 1z" /></svg>;
export const Plus = () => <svg viewBox="0 0 24 24" {...S} strokeWidth={2.4}><path d="M12 5v14M5 12h14" /></svg>;
export const Logo = () => <svg viewBox="0 0 512 512" aria-hidden="true">
  <defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5b6bff" /><stop offset="1" stopColor="#3a2fd6" /></linearGradient></defs>
  <rect width="512" height="512" rx="120" fill="url(#lg)" />
  <g transform="translate(262 256) scale(1.2)">
    <rect x="-150" y="-110" width="200" height="150" rx="34" fill="#fff" /><path d="M-110 40l-10 50 55-50z" fill="#fff" />
    <rect x="-30" y="-30" width="190" height="140" rx="34" fill="#ffd34d" /><path d="M120 110l12 46-52-46z" fill="#ffd34d" />
    <text x="-50" y="-12" fontFamily="'Outfit Variable', Outfit, 'Inter Variable', Inter, sans-serif" fontWeight="700" fontSize="96" fill="#3a2fd6" textAnchor="middle">A</text>
    <text x="65" y="78" fontFamily="'Outfit Variable', Outfit, 'Inter Variable', Inter, sans-serif" fontWeight="700" fontSize="96" fill="#3a2fd6" textAnchor="middle">ä</text>
  </g></svg>;
export const Up = () => <svg viewBox="0 0 24 24" {...S}><path d="M6 15l6-6 6 6" /></svg>;
export const Down = () => <svg viewBox="0 0 24 24" {...S}><path d="M6 9l6 6 6-6" /></svg>;
export const Edit = () => <svg viewBox="0 0 24 24" {...S}><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z" /><path d="M13.5 6.5l4 4" /></svg>;
export const Trash = () => <svg viewBox="0 0 24 24" {...S}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>;
export const Gear = () => <svg viewBox="0 0 24 24" {...S}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>;
export const Path = () => <svg viewBox="0 0 24 24" {...S}><circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h6a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h6"/></svg>;
export const More = () => <svg viewBox="0 0 24 24" {...S}><circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/></svg>;
export const Star = () => <svg viewBox="0 0 24 24"><path fill="#ffb627" stroke="#e08a00" strokeWidth="1.2" d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5L2.5 9.3l6.6-.8z" /></svg>;
export const ART: Record<string, JSX.Element> = {
  balloons: <svg viewBox="0 0 70 70"><path d="M24 44q2 10-3 20" stroke="#667099" fill="none" /><ellipse cx="24" cy="26" rx="13" ry="16" fill="#ff5a4e" /><ellipse cx="19" cy="20" rx="4" ry="6" fill="#fff" opacity=".45" /><path d="M47 40q-1 12 4 22" stroke="#667099" fill="none" /><ellipse cx="47" cy="23" rx="12" ry="15" fill="#2f45f0" /><ellipse cx="43" cy="17" rx="3.5" ry="5.5" fill="#fff" opacity=".45" /></svg>,
  penalty: <svg viewBox="0 0 70 70"><path d="M8 50V16h54v34" fill="none" stroke="#fff" strokeWidth="4" /><path d="M8 50V16h54v34" fill="none" stroke="#2f45f0" strokeWidth="2" /><path d="M14 22h42M14 30h42M14 38h42M22 16v34M35 16v34M48 16v34" stroke="#8a93c8" strokeWidth="1" /><rect x="40" y="20" width="16" height="9" rx="3" fill="#ff5a4e" /><circle cx="30" cy="58" r="7" fill="#fff" stroke="#2b2f4a" strokeWidth="2" /><circle cx="30" cy="58" r="2.5" fill="#2b2f4a" /></svg>,
  arhunt: <svg viewBox="0 0 70 70"><rect x="20" y="8" width="30" height="54" rx="6" fill="#2b2f4a" /><rect x="23" y="13" width="24" height="42" rx="3" fill="#bfe6ff" /><circle cx="12" cy="22" r="7" fill="#ff5a4e" /><circle cx="35" cy="30" r="8" fill="#2ec4b6" /><circle cx="60" cy="40" r="6" fill="#ffb627" /><path d="M8 54q27 12 54 0" fill="none" stroke="#9b5de5" strokeWidth="2.5" strokeDasharray="4 3" /></svg>,
  memory: <svg viewBox="0 0 70 70"><rect x="8" y="12" width="24" height="32" rx="5" fill="#2f45f0" transform="rotate(-8 20 28)" /><rect x="36" y="20" width="24" height="32" rx="5" fill="#fff" stroke="#2f45f0" strokeWidth="3" transform="rotate(7 48 36)" /><circle cx="48" cy="36" r="5" fill="#ff5a4e" /></svg>,
  scramble: <svg viewBox="0 0 70 70"><rect x="6" y="30" width="20" height="20" rx="4" fill="#ffb627" /><rect x="25" y="16" width="20" height="20" rx="4" fill="#2ec4b6" transform="rotate(10 35 26)" /><rect x="44" y="32" width="20" height="20" rx="4" fill="#ff5a4e" transform="rotate(-8 54 42)" /></svg>,
  maze: <svg viewBox="0 0 70 70" fill="none" stroke="#2f45f0" strokeWidth="4" strokeLinecap="round"><rect x="8" y="8" width="54" height="54" rx="6" /><path d="M8 24h30M24 40h30M38 24v16M24 40v22" /><circle cx="16" cy="52" r="5" fill="#ff5a4e" stroke="none" /></svg>
};
