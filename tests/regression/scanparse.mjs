// Checks parseOCR on synthetic OCR output shaped like a three-column vocab table (The New Best Shots layout):
// columns read as separate blocks, wrapped cells, headings, a publisher footer and a translation glued onto
// the end of an example sentence. Run: node tests/regression/scanparse.mjs (Node >= 22.18 strips the types).
import { parseFile, parseOCR } from '../../src/lib/scanParse.ts';

const COLS = [60, 300, 560], H = 12, LH = 18;
let fails = 0;
const ok = (n, c, x = '') => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' ' + JSON.stringify(x))); };
/** One OCR "line" per text fragment, like Tesseract reading each column as its own block. */
function frag(text, col, row, dx = 0) {
  let x = COLS[col] + dx; const y = 100 + row * LH;
  return { words: text.split(' ').map(t => { const b = { x0: x, y0: y, x1: x + t.length * 7, y1: y + H }; x = b.x1 + 4; return { text: t, bbox: b }; }) };
}
// shuffled by column on purpose: term column first, then examples, then translations
const lines = [
  frag('2 Getting around', 0, 0),
  frag('On the road', 0, 1),
  frag('to catch the bus', 0, 2), frag('to change trains in …', 0, 4), frag('(name of town)', 0, 5),
  frag('to be late for school/', 0, 6), frag('work', 0, 7), frag('timetable', 0, 9), frag('crossing', 0, 10),
  frag('We ran to catch the bus', 1, 2), frag('before it left.', 1, 3), frag('You have to change trains', 1, 4),
  frag('in Linz.', 1, 5), frag('Tom was late for school', 1, 6), frag('again today.', 1, 7),
  frag('The timetable is online', 1, 9), frag('Wait at the crossing.', 1, 10),
  frag('den Bus erwischen', 2, 2), frag('in … umsteigen', 2, 4), frag('(Name der Stadt)', 2, 5),
  frag('zu spät zur Schule/', 2, 6), frag('Arbeit kommen', 2, 7), frag('Fahrplan', 2, 9, -3), frag('Kreuzung, Übergang', 2, 10),
  frag('The Best Shots 2 | VocabExtra © Verlag Example, Wien', 0, 13), frag('7', 2, 13, 180)
];
const r = parseOCR(lines);
const get = t => r.find(e => e.term.startsWith(t)) || {};
ok('5 entries, headings and footer dropped', r.length === 5, r.map(e => e.term));
ok('wrapped example joined', get('to catch').ex === 'We ran to catch the bus before it left.' && get('to catch').tr === 'den Bus erwischen', get('to catch'));
ok('wrapped word with brackets joined', get('to change').term === 'to change trains in … (name of town)' && get('to change').tr === 'in … umsteigen (Name der Stadt)', get('to change'));
ok('word ending in "/" continues', get('to be late').term === 'to be late for school/ work' && get('to be late').tr === 'zu spät zur Schule/ Arbeit kommen', get('to be late'));
ok('example without full stop still ends at the next entry', get('timetable').ex === 'The timetable is online' && get('timetable').tr === 'Fahrplan', get('timetable'));
ok('last row', get('crossing').tr === 'Kreuzung, Übergang', get('crossing'));

// translation glued to the example as one OCR line; Tesseract umlaut slips in the German column
const glued = [
  { words: [...frag('brave', 0, 0).words, ...frag('She was brave enough.', 1, 0).words, ...frag('mutig', 2, 0, -6).words] },
  frag('stubborn', 0, 1), frag('He is so stubborn.', 1, 1), frag('starrképfig', 2, 1),
  frag('reliable', 0, 2), frag('A reliable friend.', 1, 2), frag('zuverlässig, vertrauenswiirdig', 2, 2)
];
const g = parseOCR(glued);
ok('glued translation lands in its column', g[0] && g[0].ex === 'She was brave enough.' && g[0].tr === 'mutig', g[0]);
ok('é read for ö is fixed', g[1] && g[1].tr === 'starrköpfig', g[1]);
ok('ii read for ü is fixed', g[2] && g[2].tr === 'zuverlässig, vertrauenswürdig', g[2]);

// two columns (word | translation) keep working
const two = [frag('le vélo', 0, 0), frag('la rue', 0, 1), frag('das Fahrrad', 2, 0), frag('die Straße', 2, 1)];
const t = parseOCR(two);
ok('two columns', t.length === 2 && t[0].tr === 'das Fahrrad' && t[1].term === 'la rue', t);

// file import: CSV with header, quotes and semicolons; text file with tabs and an empty example column
const csv = parseFile('vok.csv', '\uFEFFWort;Beispiel;Übersetzung\r\nto be keen on sth;"She is keen on surfing; every weekend.";etw. gerne machen\r\n"bald";;Glatze\r\n\r\nshy;;"schüchtern, scheu"\r\n');
ok('CSV: header skipped, 3 rows', csv.length === 3, csv);
ok('CSV: quoted cell with ";"', csv[0] && csv[0].ex === 'She is keen on surfing; every weekend.' && csv[0].tr === 'etw. gerne machen', csv[0]);
ok('CSV: empty example', csv[1] && csv[1].term === 'bald' && csv[1].ex === '' && csv[1].tr === 'Glatze', csv[1]);
ok('CSV: comma inside quotes', csv[2] && csv[2].tr === 'schüchtern, scheu', csv[2]);
const commas = parseFile('x.csv', 'brave,They were brave.,mutig\nlazy,,faul\n');
ok('CSV with commas', commas.length === 2 && commas[0].tr === 'mutig' && commas[1].tr === 'faul', commas);
const txt = parseFile('vok.txt', 'pale\tHis skin was pale.\tblass\nto do practical work\t\tpraktische Arbeit verrichten\nla rue - die Straße\n');
ok('TXT: tabs and dashes', txt.length === 3 && txt[0].ex === 'His skin was pale.' && txt[1].tr === 'praktische Arbeit verrichten' && txt[2].tr === 'die Straße', txt);

if (fails) { console.log(fails + ' failed'); process.exit(1); }
