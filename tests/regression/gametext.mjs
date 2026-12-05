// Checks src/lib/gameText.ts (short labels for the mini games). Run: node tests/regression/gametext.mjs
import { gameLabel, gameTr, fitsGame, gameItems } from '../../src/lib/gameText.ts';
let bad = 0;
const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b))); };
eq('G1 note in brackets', gameLabel('to enjoy … (verb + -ing)'), 'to enjoy');
eq('G2 ellipsis inside', gameLabel('to be born and raised in …'), 'to be born and raised in');
eq('G3 plain word kept', gameLabel('freckles'), 'freckles');
eq('G4 slash kept', gameLabel('slim / thin'), 'slim / thin');
eq('G5 bracket inside a word kept', gameLabel('Klassen(zimmer)-Routine'), 'Klassen(zimmer)-Routine');
eq('G6 first meaning', gameTr('vertrauenswürdig, glaubhaft, zuverlässig'), 'vertrauenswürdig');
eq('G7 German article stays', gameTr('der Nachbar, die Nachbarin'), 'der Nachbar');
eq('G8 fits', [fitsGame('snub nose'), fitsGame('to establish strict classroom routines'), fitsGame('Höchstgeschwindigkeitsbegrenzung')], [true, false, false]);
const W = [
  { id: 'a', term: 'to like / dislike doing sports / playing football', tr: 'gerne / ungern Sport betreiben' },
  { id: 'b', term: 'skinny', tr: 'dünn' }, { id: 'c', term: 'slim / thin', tr: 'dünn, schlank' },
  { id: 'd', term: 'pale', tr: 'blass' }, { id: 'e', term: 'to enjoy … (verb + -ing)', tr: 'Spaß haben an …' }
];
const g = gameItems(W, 3);
eq('G9 short ones, deduped after shortening', g.map(x => x.id), ['b', 'd', 'e']);
eq('G10 labels shortened, id kept', g[2], { id: 'e', term: 'to enjoy', tr: 'Spaß haben an' });
eq('G11 fills up with long ones', gameItems(W, 4).map(x => x.id), ['b', 'd', 'e', 'a']);
eq('G12 originals untouched', W[4].term, 'to enjoy … (verb + -ing)');
process.exit(bad ? 1 : 0);
