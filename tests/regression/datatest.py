import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rt import *
import asyncio, json
exec(open(os.path.join(HERE, "phase2b.py")).read().split('\nasync def main(')[0])
# Data safety: unreadable/invalid saved data are never overwritten, backup reminder, second window warning.
IDB_GET = """k => new Promise(res => { const r = indexedDB.open('vokabeltraining'); r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => { res(q.result === undefined ? null : q.result); r.result.close(); }; }; })"""
IDB_PUT = """([k, v]) => new Promise(res => { const r = indexedDB.open('vokabeltraining'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => { r.result.close(); res(1); }; }; })"""
async def m():
    async with async_playwright() as p:
        b = await p.chromium.launch(**LAUNCH)
        ctx, pg, errs = await newpage(b, lrs=False)
        await pg.wait_for_timeout(500)
        good = await pg.evaluate(IDB_GET, 'data')
        # D1 invalid data: banner, copy kept, nothing overwritten
        await pg.evaluate(IDB_PUT, ['data', {'v': 2, 'books': 'kaputt', 'marker': 7}])
        await pg.reload(); await pg.wait_for_timeout(900)
        ok('D1 Warnbanner bei beschädigten Daten', await pg.locator('#healthbar').count() == 1 and 'beschädigt' in await pg.inner_text('#healthbar'))
        await pg.wait_for_timeout(600)
        cur = await pg.evaluate(IDB_GET, 'data'); cor = await pg.evaluate(IDB_GET, 'data-corrupt')
        ok('D2 Daten unverändert, Kopie aufgehoben', cur and cur.get('marker') == 7 and cor and cor.get('marker') == 7, str(cur)[:80])
        await pg.click('#healthbar button:has-text("Trotzdem")'); await pg.wait_for_timeout(200)
        await pg.click('.modal button:has-text("Daten löschen")'); await pg.wait_for_timeout(600)
        ok('D3 „Trotzdem neu starten“ blendet das Banner aus', await pg.locator('#healthbar').count() == 0)
        # D4 backup reminder when words were practised and no backup exists
        good['backup'] = None; n = 0
        for bk in good['books']:
            for c in bk['chapters']:
                for it in c['items']:
                    if n < 30 and not it.get('optional'): it['level'] = 1; n += 1
        good.pop('backup', None)
        await pg.evaluate(IDB_PUT, ['data', good]); await pg.reload(); await pg.wait_for_timeout(900)
        ok('D4 Sicherungs-Erinnerung sichtbar', await pg.locator('#bkremind').count() == 1)
        async with pg.expect_download() as dl:
            await pg.click('#bkremind button')
        await dl.value; await pg.wait_for_timeout(500)
        ok('D5 nach der Sicherung weg', await pg.locator('#bkremind').count() == 0)
        # D6 second window warns
        pg2 = await ctx.new_page(); await pg2.goto(BASE); await pg2.wait_for_timeout(800)
        await pg2.click('.books .seg:not(.more) >> nth=1'); await pg2.wait_for_timeout(700)
        ok('D6 zweites Fenster: Hinweis im ersten', await pg.locator('#healthbar').count() == 1 and 'anderen Fenster' in await pg.inner_text('#healthbar'))
        # D6b the warned window must not write over the newer data of the other window
        keep = (await pg2.evaluate(IDB_GET, 'data'))['bookId']
        await pg.click('.books .seg:not(.more) >> nth=0'); await pg.wait_for_timeout(700)
        ok('D6b gewarntes Fenster überschreibt nichts', (await pg2.evaluate(IDB_GET, 'data'))['bookId'] == keep)
        # D7 a damaged word (no translation, term null) is repaired, not a reason to lock the data
        d2 = await pg2.evaluate(IDB_GET, 'data')
        d2['books'][0]['chapters'][0]['items'].append({'id': 'bad1', 'term': None, 'tr': 3}); d2['books'][0]['chapters'][0]['items'][0].pop('tr', None)
        await pg2.evaluate(IDB_PUT, ['data', d2]); await pg2.reload(); await pg2.wait_for_timeout(900)
        ok('D7 kleiner Schaden wird repariert, kein Warnbanner', await pg2.locator('#healthbar').count() == 0 and await pg2.locator('#todaybtn').count() == 1)
        cor = await pg2.evaluate(IDB_GET, 'data-corrupt')
        ok('D8 reparierte Wörter: Original als Kopie aufgehoben', cor and 'bad1' in json.dumps(cor))
        ok('Z keine JS-Fehler', not errs, errs[:2])
        await b.close()
    print('\n'.join(res))
asyncio.run(m())
