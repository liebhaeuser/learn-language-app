import type { Book } from '../state';
import { isSent, uid } from './text';

/* Selbst erstellte Beispielvokabeln passend zu den Kapitelthemen – keine Abschrift aus den Schulbüchern. */
const SEED: { id: string; title: string; lang: 'fr' | 'en'; chapters: [string, [string, string][]][] }[] = [
  { id: 'fr', title: 'Découvertes 1', lang: 'fr', chapters: [
    ['Unité 1 · Bonjour', [['bonjour', 'hallo, guten Tag'], ['salut', 'hallo, tschüss'], ['merci', 'danke'], ['au revoir', 'auf Wiedersehen'], ['oui', 'ja'], ['non', 'nein'], ['le copain', 'der Freund'], ['la copine', 'die Freundin'], ["l'école", 'die Schule'], ['la classe', 'die Klasse'], ['le professeur', 'der Lehrer'], ['la rue', 'die Straße'], ['habiter', 'wohnen'], ["s'appeler", 'heißen'], ["aujourd'hui", 'heute'],
      ["Je m'appelle Léa.", 'Ich heiße Léa.'], ["J'habite à Paris.", 'Ich wohne in Paris.'], ["Qu'est-ce que tu fais ?", 'Was machst du?']]],
    ['Unité 2 · Les copains', [['jouer', 'spielen'], ['aimer', 'mögen, lieben'], ['le chat', 'die Katze'], ['le chien', 'der Hund'], ['la cour', 'der Hof'], ['avec', 'mit'], ['ensemble', 'zusammen'], ['le foot', 'der Fußball'], ['le vélo', 'das Fahrrad'], ['la musique', 'die Musik'], ['écouter', 'hören, zuhören'], ['regarder', 'anschauen, ansehen'], ['danser', 'tanzen'], ['chanter', 'singen'], ['la photo', 'das Foto'],
      ["J'aime jouer au foot avec mes copains.", 'Ich spiele gern mit meinen Freunden Fußball.'], ['Il y a un chat dans la cour.', 'Im Hof ist eine Katze.'], ['Nous écoutons de la musique ensemble.', 'Wir hören zusammen Musik.']]]
  ] },
  { id: 'en', title: 'way2go! 5', lang: 'en', chapters: [
    ['Unit 1 · Holidays', [['beach', 'der Strand'], ['luggage', 'das Gepäck'], ['to book', 'buchen, reservieren'], ['abroad', 'im Ausland, ins Ausland'], ['sightseeing', 'die Besichtigung'], ['accommodation', 'die Unterkunft'], ['passport', 'der Reisepass'], ['flight', 'der Flug'], ['to arrive', 'ankommen'], ['to leave', 'abfahren, verlassen'], ['destination', 'das Reiseziel'], ['souvenir', 'das Andenken'], ['to pack', 'packen'], ['campsite', 'der Campingplatz'], ['sunscreen', 'die Sonnencreme'],
      ['We stayed at a small hotel by the sea.', 'Wir wohnten in einem kleinen Hotel am Meer.'], ['Our flight was delayed by two hours.', 'Unser Flug hatte zwei Stunden Verspätung.']]],
    ['Unit 2 · Sport', [['referee', 'der Schiedsrichter'], ['to train', 'trainieren'], ['competition', 'der Wettkampf'], ['to win', 'gewinnen'], ['to lose', 'verlieren'], ['team', 'die Mannschaft'], ['coach', 'der Trainer'], ['match', 'das Spiel, das Match'], ['goal', 'das Tor, das Ziel'], ['to score', 'ein Tor schießen, punkten'], ['stadium', 'das Stadion'], ['fan', 'der Fan'], ['injury', 'die Verletzung'], ['to compete', 'antreten'], ['medal', 'die Medaille'],
      ['She has been training for the race all year.', 'Sie hat das ganze Jahr für das Rennen trainiert.'], ['Our team won the match in the last minute.', 'Unsere Mannschaft gewann das Spiel in der letzten Minute.']]]
  ] }
];

export function seedBooks(): Book[] {
  return SEED.map(b => ({
    id: b.id, title: b.title, lang: b.lang,
    chapters: b.chapters.map(([title, items]) => ({
      id: uid(), title,
      items: items.map(([term, tr]) => ({ id: uid(), kind: isSent(term) ? 'sentence' as const : 'word' as const, term, tr, level: 0 }))
    }))
  }));
}
