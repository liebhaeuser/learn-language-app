import type { Book } from '../state';
import { isSent, uid } from './text';

/* Self-made sample vocab matching the chapter topics – never copied from the textbooks (this repo is public).
   Learners add the real book pages with the scan or the paste form. */
export const EN_TITLE = 'The New Best Shots 1';
const SEED: { id: string; title: string; lang: 'fr' | 'en'; chapters: [string, [string, string][]][] }[] = [
  { id: 'fr', title: 'Découvertes 1', lang: 'fr', chapters: [
    ['Unité 1 · Bonjour', [['bonjour', 'hallo, guten Tag'], ['salut', 'hallo, tschüss'], ['merci', 'danke'], ['au revoir', 'auf Wiedersehen'], ['oui', 'ja'], ['non', 'nein'], ['le copain', 'der Freund'], ['la copine', 'die Freundin'], ["l'école", 'die Schule'], ['la classe', 'die Klasse'], ['le professeur', 'der Lehrer'], ['la rue', 'die Straße'], ['habiter', 'wohnen'], ["s'appeler", 'heißen'], ["aujourd'hui", 'heute'],
      ["Je m'appelle Léa.", 'Ich heiße Léa.'], ["J'habite à Paris.", 'Ich wohne in Paris.'], ["Qu'est-ce que tu fais ?", 'Was machst du?']]],
    ['Unité 2 · Les copains', [['jouer', 'spielen'], ['aimer', 'mögen, lieben'], ['le chat', 'die Katze'], ['le chien', 'der Hund'], ['la cour', 'der Hof'], ['avec', 'mit'], ['ensemble', 'zusammen'], ['le foot', 'der Fußball'], ['le vélo', 'das Fahrrad'], ['la musique', 'die Musik'], ['écouter', 'hören, zuhören'], ['regarder', 'anschauen, ansehen'], ['danser', 'tanzen'], ['chanter', 'singen'], ['la photo', 'das Foto'],
      ["J'aime jouer au foot avec mes copains.", 'Ich spiele gern mit meinen Freunden Fußball.'], ['Il y a un chat dans la cour.', 'Im Hof ist eine Katze.'], ['Nous écoutons de la musique ensemble.', 'Wir hören zusammen Musik.']]]
  ] },
  { id: 'en', title: EN_TITLE, lang: 'en', chapters: [
    ['Unit 1 · A new start', [['brother', 'der Bruder'], ['sister', 'die Schwester'], ['parents', 'die Eltern'], ['siblings', 'die Geschwister'], ['to grow up', 'aufwachsen'], ['neighbour', 'der Nachbar, die Nachbarin'], ['free time', 'die Freizeit'], ['hobby', 'das Hobby'], ['curly', 'lockig'], ['freckles', 'die Sommersprossen'], ['tall', 'groß'], ['friendly', 'freundlich'], ['shy', 'schüchtern'], ['funny', 'lustig'], ['lazy', 'faul'], ['timetable', 'der Stundenplan'], ['classmate', 'der Mitschüler, die Mitschülerin'], ['subject', 'das Unterrichtsfach'],
      ['I have got two older brothers.', 'Ich habe zwei ältere Brüder.'], ['My best friend has long dark hair.', 'Meine beste Freundin hat lange dunkle Haare.'], ['Our new classroom is on the second floor.', 'Unser neues Klassenzimmer ist im zweiten Stock.']]]
  ] }
];

const toBook = (b: typeof SEED[number]): Book => ({
    id: b.id, title: b.title, lang: b.lang,
    chapters: b.chapters.map(([title, items]) => ({
      id: uid(), title,
      items: items.map(([term, tr]) => ({ id: uid(), kind: isSent(term) ? 'sentence' as const : 'word' as const, term, tr, level: 0 }))
    }))
});

export function seedBooks(): Book[] {
  return SEED.map(toBook);
}

/** The English sample book used to be "way2go! 5" (two chapters, 34 entries). Existing installs get
    "The New Best Shots 1" instead: an untouched old sample book is replaced in place (same id, so the
    current book and settings stay), a book the learner has worked with is kept and the new one is added. */
export function swapEnglishBook(books: Book[]): Book[] {
  if (books.some(b => b.title === EN_TITLE)) return books;
  const nb = toBook(SEED.find(b => b.id === 'en')!);
  const i = books.findIndex(b => b.id === 'en' && b.title === 'way2go! 5');
  const old = books[i];
  const untouched = !!old && old.chapters.map(c => c.title).join('|') === 'Unit 1 · Holidays|Unit 2 · Sport'
    && old.chapters.reduce((n, c) => n + c.items.length, 0) === 34
    && old.chapters.every(c => c.items.every(it => !it.level && !it.due && !it.miss && !it.day));
  if (untouched) return books.map((b, j) => j === i ? nb : b);
  return [...books, books.some(b => b.id === 'en') ? { ...nb, id: 'en-nbs1' } : nb];
}
