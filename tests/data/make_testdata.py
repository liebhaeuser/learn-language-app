"""Builds backup files (Settings > Sicherung laden) with test data of different sizes. Run: python3 tests/data/make_testdata.py"""
import json, random, os, datetime
random.seed(7)
HERE = os.path.dirname(os.path.abspath(__file__))
TODAY = datetime.date.today()
day = lambda n: (TODAY + datetime.timedelta(days=n)).isoformat()
EN = "house/Haus dog/Hund cat/Katze book/Buch school/Schule teacher/Lehrer friend/Freund water/Wasser apple/Apfel bread/Brot table/Tisch chair/Stuhl window/Fenster door/Tür garden/Garten street/Straße city/Stadt river/Fluss mountain/Berg sea/Meer sun/Sonne moon/Mond star/Stern tree/Baum flower/Blume bird/Vogel fish/Fisch horse/Pferd car/Auto bus/Bus train/Zug plane/Flugzeug bike/Fahrrad ball/Ball game/Spiel song/Lied picture/Bild letter/Brief phone/Telefon computer/Computer kitchen/Küche bedroom/Schlafzimmer breakfast/Frühstück lunch/Mittagessen dinner/Abendessen money/Geld shop/Laden market/Markt doctor/Arzt hospital/Krankenhaus family/Familie brother/Bruder sister/Schwester mother/Mutter father/Vater uncle/Onkel aunt/Tante birthday/Geburtstag holiday/Urlaub weather/Wetter rain/Regen snow/Schnee wind/Wind summer/Sommer winter/Winter morning/Morgen evening/Abend night/Nacht week/Woche month/Monat year/Jahr".split()
FR = "maison/Haus chien/Hund chat/Katze livre/Buch école/Schule professeur/Lehrer ami/Freund eau/Wasser pomme/Apfel pain/Brot table/Tisch chaise/Stuhl fenêtre/Fenster porte/Tür jardin/Garten rue/Straße ville/Stadt rivière/Fluss montagne/Berg mer/Meer soleil/Sonne lune/Mond étoile/Stern arbre/Baum fleur/Blume oiseau/Vogel poisson/Fisch cheval/Pferd voiture/Auto bus/Bus train/Zug avion/Flugzeug vélo/Fahrrad ballon/Ball jeu/Spiel chanson/Lied image/Bild lettre/Brief téléphone/Telefon cuisine/Küche chambre/Zimmer".split()
ADJ_EN = "big/groß small/klein old/alt new/neu red/rot blue/blau happy/glücklich fast/schnell slow/langsam cold/kalt hot/heiß".split()
ADJ_FR = "grand/groß petit/klein vieux/alt nouveau/neu rouge/rot bleu/blau content/froh rapide/schnell lent/langsam froid/kalt chaud/heiß".split()
def pairs(base, adj, n):
    out = [tuple(x.split('/')) for x in base]
    for a in adj:
        for b in base:
            if len(out) >= n: return out[:n]
            (t, g), (at, ag) = tuple(b.split('/')), tuple(a.split('/'))
            out.append((at + ' ' + t, ag + ' ' + g))
    return out[:n]
_id = [0]
def item(t, g, level, due=None, miss=0):
    _id[0] += 1
    i = {'id': 't%05d' % _id[0], 'kind': 'word', 'term': t, 'tr': g, 'level': level}
    if due: i['due'] = due
    if level: i['up'] = day(-random.randint(1, 20))
    if miss: i['miss'] = miss
    return i
def chapters(prs, per, prefix, mode):
    chs = []
    for k in range(0, len(prs), per):
        its = []
        for t, g in prs[k:k + per]:
            if mode == 'new': its.append(item(t, g, 0))
            else:
                lv = random.choice([0, 0, 1, 1, 2, 3, 4, 5]) if mode == 'mixed' else random.choice([0, 1, 2, 3])
                due = day(random.choice([-30, -10, -3, -1, 0, 0, 1, 2, 5, 9, 20])) if lv else None
                if mode == 'backlog' and lv: due = day(-random.randint(1, 8)) if random.random() < 0.1 else day(random.choice([1, 2, 5, 9, 20, 30]))   # about 60 overdue
                its.append(item(t, g, lv, due, random.choice([0, 0, 0, 1, 2]) if lv else 0))
        chs.append({'id': '%s%02d' % (prefix, len(chs) + 1), 'title': 'Unit %d' % (len(chs) + 1), 'items': its})
    return chs
def pack(name, books, points, bookId):
    d = {'v': 1, 'points': points, 'demo': False, 'bookId': bookId, 'books': books, 'sets': {}, 'games': {}, 'onboarded': True, 'seen': '9.9.9', 'enSwap': 1,
         'days': [day(-i) for i in (6, 4, 3, 1, 0)] if points else [],
         'settings': {'auto': True, 'slow': False, 'piper': True, 'voices': {}, 'lrs': {'on': False, 'lenient': False, 'meaning': False, 'kidMayGrade': False, 'hideTimer': False, 'readAll': False, 'readable': False, 'noPercent': False}}}
    json.dump({'app': 'vokabeltraining', 'exported': datetime.datetime.now().isoformat(), 'data': d}, open(os.path.join(HERE, name), 'w'), ensure_ascii=False)
    n = sum(len(c['items']) for b in books for c in b['chapters']); print(name, n, 'Woerter')
en = pairs(EN, ADJ_EN, 800); fr = pairs(FR, ADJ_FR, 200)
pack('1-neustart.json', [{'id': 'b1', 'title': 'Testbuch Neustart', 'lang': 'en', 'chapters': chapters(en[:15], 15, 'a', 'new')}], 0, 'b1')
pack('2-schulbuch.json', [{'id': 'b1', 'title': 'Testbuch Schulbuch', 'lang': 'en', 'chapters': chapters(en[:100], 34, 'a', 'week')}], 640, 'b1')
pack('3-gross.json', [{'id': 'b1', 'title': 'Testbuch Gross', 'lang': 'en', 'chapters': chapters(en[:800], 40, 'a', 'backlog')}], 3000, 'b1')
pack('4-zwei-buecher.json', [{'id': 'b1', 'title': 'Testbuch English', 'lang': 'en', 'chapters': chapters(en[:120], 30, 'a', 'mixed')}, {'id': 'b2', 'title': 'Testbuch Francais', 'lang': 'fr', 'chapters': chapters(fr[:120], 30, 'f', 'mixed')}], 1500, 'b1')
