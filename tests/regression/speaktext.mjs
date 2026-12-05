// Checks spokenText (what is read aloud: no bracketed notes, slashes read as or / ou / oder). Run: node tests/regression/speaktext.mjs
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
// slashes between alternatives, by language
const byLang = [
  ['to have a small / big family', 'en', 'to have a small or big family'],
  ['to like/dislike doing sports/ playing football', 'en', 'to like or dislike doing sports or playing football'],
  ['blue / green / brown eyes', 'en', 'blue or green or brown eyes'],
  ['le copain / la copine', 'fr', 'le copain ou la copine'],
  ["l'école/le collège", 'fr', "l'école ou le collège"],
  ['sich mit Freunden/Freundinnen treffen', 'de', 'sich mit Freunden oder Freundinnen treffen'],
  ['Schüler/in an der … (Name der Schule) sein', 'de', 'Schüler oder Schülerin an der sein'],
  ['strenge Klassen(zimmer)-Routine / -Regeln', 'de', 'strenge Klassenzimmer-Routine oder Regeln'],
  ['to be/in', 'en', 'to be or in'],
  ['1/2 cup', 'en', '1/2 cup']
];
for (const [i, l, o] of byLang) { const r = spokenText(i, l); const ok = r === o; if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + ' ' + JSON.stringify(i) + (ok ? '' : ' -> ' + JSON.stringify(r))); }
for (const [i, o] of cases) { const r = spokenText(i); const ok = r === o; if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + JSON.stringify(i) + (ok ? '' : ' -> ' + JSON.stringify(r))); }
if (fails) { console.log(fails + ' failed'); process.exit(1); }
