import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rt import *
import asyncio
exec(open(os.path.join(HERE, "phase2b.py")).read().split('\nasync def main(')[0])
async def m():
    async with async_playwright() as p:
        b = await p.chromium.launch(**LAUNCH)
        ctx, pg, errs = await newpage(b, lrs=True)
        # Sophie 1: reload after the last answer of a review session must not crash
        await pg.click('#todaybtn'); await pg.wait_for_timeout(300)
        # LRS: 3 new words a day, so 3 questions
        for k in range(2): await solve(pg); await pg.click('#nx'); await pg.wait_for_timeout(150)
        await solve(pg); await pg.wait_for_timeout(500)       # last question answered, "Ergebnis" not yet tapped
        await pg.reload(); await pg.wait_for_timeout(800)
        ok('S1 Neuladen nach letzter Antwort: kein Absturz (Ergebnis oder Startseite)', await pg.locator('#today').count() == 1 or 'geschafft' in await pg.inner_text('main'), (await pg.inner_text('main'))[:60].replace('\n',' | '))
        # broken saved run must not block the app
        await pg.evaluate("localStorage.setItem('vokabel-run', JSON.stringify({bookId:'en',pool:['x'],mode:'mix',dir:'fd',queue:[],q:{id:'zzz'},answered:false,review:true}))")
        await pg.reload(); await pg.wait_for_timeout(800)
        ok('S2 kaputter Lauf blockiert die App nicht', await pg.locator('.hero, #today, .welcome').count() >= 1)
        # almost: no level-up, due tomorrow
        await pg.goto(BASE+'#settings'); await pg.wait_for_timeout(300)
        # new word 'Noch nicht' is no mistake
        await day(pg, 1); await pg.goto(BASE+'#home'); await pg.wait_for_timeout(400)
        print('BODY', (await pg.inner_text('main'))[:200].replace(chr(10),' | '))
        await pg.click('#todaybtn'); await pg.wait_for_timeout(300)
        neu = None
        for k in range(12):
            if await pg.locator('#q.intro').count():
                if await pg.locator('#introShow').count(): await pg.click('#introShow'); await pg.wait_for_timeout(80)
                await pg.click('#introNext'); await pg.wait_for_timeout(150)
            if await pg.locator('#q[data-neu]').count():
                await solve(pg, correct=False); neu = True; break
            await solve(pg); await pg.click('#nx'); await pg.wait_for_timeout(120)
        await pg.wait_for_timeout(500)
        d = await data(pg)
        its = [i for c in d['books'][1]['chapters'] for i in c['items']]
        ok('S3 neues Wort falsch: kein Fehlerzähler', neu and not any((i.get('miss') or 0) > 0 and i.get('level',0) == 0 and i.get('hits') is None for i in its), neu)
        # praise variety: no identical text twice in a row over many answers
        await pg.click('#nx'); await pg.wait_for_timeout(150)
        texts = []
        for k in range(14):
            if not await pg.locator('#q').count(): break
            await solve(pg); await pg.wait_for_timeout(100)
            if await pg.locator('#fb .fb b').count(): texts.append((await pg.locator('#fb .fb b').first.inner_text()).strip())
            if await pg.locator('#nx').count(): await pg.click('#nx'); await pg.wait_for_timeout(100)
        rep = [i for i in range(1, len(texts)) if texts[i] == texts[i-1]]
        ok('L1 Lob: nie derselbe Text direkt hintereinander', not rep and len(texts) >= 3, texts)
        ok('L2 Lob: mehrere verschiedene Texte', len(set(texts)) >= 2, set(texts))
        ok('Z keine JS-Fehler', not errs, errs[:2])
        await b.close()
    print('\n'.join(res))
asyncio.run(m())
