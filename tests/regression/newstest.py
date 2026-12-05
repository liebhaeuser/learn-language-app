import json, os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rt import *
import asyncio
exec(open(os.path.join(HERE, "phase2b.py")).read().split('\nasync def main(')[0])
async def m():
    async with async_playwright() as p:
        b = await p.chromium.launch(**LAUNCH)
        ctx, pg, errs = await newpage(b, lrs=False)
        ok('N1 neue Installation: kein Neu-Hinweis', await pg.locator('#newv').count()==0)
        await pg.goto(BASE+'#settings'); await pg.wait_for_timeout(300)
        ver = json.load(open(os.path.join(REPO, 'package.json')))['version']
        ok('N2 Version in Einstellungen', 'Version ' + ver in await pg.inner_text('main'), ver)
        # simulate existing user without "seen"
        await pg.wait_for_timeout(500)
        await pg.evaluate("""() => new Promise(res => { const r = indexedDB.open('vokabeltraining', 1); r.onsuccess = () => { const tx = r.result.transaction('kv','readwrite'); const s = tx.objectStore('kv'); const g = s.get('data'); g.onsuccess = () => { const d = g.result; delete d.seen; s.put(d,'data'); tx.oncomplete = () => res(); }; }; })""")
        await pg.goto(BASE); await pg.reload(); await pg.wait_for_timeout(700)
        ok('N3 bestehender Nutzer: Hinweis "Neu in Version"', await pg.locator('#newv').count()==1, await pg.locator('#newv').inner_text() if await pg.locator('#newv').count() else '')
        await pg.click('#newv button'); await pg.wait_for_timeout(300)
        t = await pg.inner_text('main')
        ok('N4 Seite zeigt 11 Versionen', all(v in t for v in ['0.3.9','0.3.8','0.3.7','0.3.5','0.3.4','0.3.3','0.3.2','0.3.1','0.3.0','0.2.0','0.1.0']) and 'Fehler' in t)
        await pg.reload(); await pg.wait_for_timeout(600)
        ok('N5 Neuladen bleibt auf der Seite', 'Was ist neu?' in await pg.inner_text('main'))
        await pg.goto(BASE+'#home'); await pg.wait_for_timeout(400)
        ok('N6 nach Ansehen verschwindet der Hinweis', await pg.locator('#newv').count()==0)
        ok('Z keine JS-Fehler', not errs, errs[:2])
        await b.close()
    print('\n'.join(res))
asyncio.run(m())
