// Checks spokenText (what is read aloud). Run: node tests/regression/speaktext.mjs
import { spokenText } from '../../src/lib/text.ts';
let fails = 0;
const cases = [
  ['to enjoy … (verb + -ing)', 'to enjoy'],
  ['to be a student at … (name of school)', 'to be a student at'],
  ['to have been interested in … (verb + -ing) one\'s entire life', 'to have been interested in one\'s entire life'],
  ['strenge Klassen(zimmer)-Routine', 'strenge Klassenzimmer-Routine'],
  ['to tell sb [sth]', 'to tell sb'],
  ['einige Stunden am Tag mit … verbringen', 'einige Stunden am Tag mit verbringen'],
  ['meine Hobbys sind …, zu meinen anderen Hobbys gehört …', 'meine Hobbys sind, zu meinen anderen Hobbys gehört'],
  ['(to) go', 'go'],
  ['(verb + -ing)', 'verb + -ing'],
  ['bonjour', 'bonjour'],
  ["Qu'est-ce que tu fais ?", "Qu'est-ce que tu fais ?"]
];
for (const [i, o] of cases) { const r = spokenText(i); const ok = r === o; if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + JSON.stringify(i) + (ok ? '' : ' -> ' + JSON.stringify(r))); }
if (fails) { console.log(fails + ' failed'); process.exit(1); }
