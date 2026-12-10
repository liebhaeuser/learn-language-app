import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rt import *
import asyncio
exec(open(os.path.join(HERE, "phase2b.py")).read().split('\nasync def main(')[0])
# Words: edit an entry in place (progress stays), move it to another chapter, search, same word with a second meaning.
IDB_GET = """k => new Promise(res => { const r = indexedDB.open('vokabeltraining'); r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => { res(q.result === undefined ? null : q.result); r.result.close(); }; }; })"""
IDB_PUT = """([k, v]) => new Promise(res => { const r = indexedDB.open('vokabeltraining'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => { r.result.close(); res(1); }; }; })"""
def find(d, id_):
    for b in d['books']:
        for c in b['chapters']:
            for i in c['items']:
                if i['id'] == id_: return b, c, i
async def m():
    async with async_playwright() as p:
        b = await p.chromium.launch(**LAUNCH)
        ctx, pg, errs = await newpage(b, lrs=False)
        await pg.wait_for_timeout(500)
        d = await pg.evaluate(IDB_GET, 'data')
        bk = next(x for x in d['books'] if x['id'] == d['bookId'])
        first = bk['chapters'][0]['items'][0]; first['level'] = 3; first['miss'] = 2
        await pg.evaluate(IDB_PUT, ['data', d]); await pg.reload(); await pg.wait_for_timeout(700)
        await pg.goto(BASE + '#words'); await pg.wait_for_timeout(500)
        li = pg.locator('.wl li').first
        await li.locator('button[aria-label$="bearbeiten"]').click(); await pg.wait_for_timeout(200)
        ok('W1 Bearbeiten-Formular offen', await pg.locator('.editform').count() == 1)
        await pg.fill('.editform input[aria-label=Deutsch]', 'Testübersetzung')
        chs = await pg.locator('.editform select option').count()
        await pg.select_option('.editform select', index=1 if chs > 1 else 0)
        await pg.click('.editform button:has-text("Speichern")'); await pg.wait_for_timeout(500)
        d2 = await pg.evaluate(IDB_GET, 'data'); b2, c2, i2 = find(d2, first['id'])
        ok('W2 Text geändert, Stufe und Fehlerzähler bleiben', i2['tr'] == 'Testübersetzung' and i2['level'] == 3 and i2.get('miss') == 2, str(i2))
        ok('W3 in anderes Kapitel verschoben', chs < 2 or c2['id'] == bk['chapters'][1]['id'], (chs, c2['id']))
        await pg.fill('#wsearch', 'Testübersetzung'); await pg.wait_for_timeout(300)
        ok('W4 Suche findet genau den Eintrag', await pg.locator('.wl li').count() == 1 and 'Testübersetzung' in await pg.inner_text('.wl'))
        await pg.fill('#wsearch', 'qqqqq'); await pg.wait_for_timeout(300)
        ok('W5 Suche ohne Treffer: Hinweis', 'Nichts gefunden' in await pg.inner_text('main'))
        await pg.fill('#wsearch', ''); await pg.wait_for_timeout(300)
        # same word, second meaning: asks first, then both exist
        term = first['term']
        sec = pg.locator('section.card').filter(has=pg.locator('.add input[name=term]')).first
        await sec.locator('input[name=term]').fill(term); await sec.locator('input[name=tr]').fill('zweite Bedeutung')
        await sec.locator('button:has-text("Hinzufügen")').click(); await pg.wait_for_timeout(300)
        ok('W6 gleiches Wort, andere Bedeutung: Rückfrage', await pg.locator('.modal').count() == 1 and 'zweite Bedeutung' in await pg.inner_text('.modal'))
        await pg.click('.modal button:has-text("Hinzufügen")'); await pg.wait_for_timeout(500)
        d3 = await pg.evaluate(IDB_GET, 'data')
        n = sum(1 for bb in d3['books'] for cc in bb['chapters'] for ii in cc['items'] if ii['term'] == term)
        ok('W7 beide Bedeutungen vorhanden', n == 2, n)
        ok('Z keine JS-Fehler', not errs, errs[:2])
        await b.close()
    print('\n'.join(res))
asyncio.run(m())
