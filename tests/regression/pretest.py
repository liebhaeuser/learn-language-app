import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rt import *
import asyncio
exec(open(os.path.join(HERE, "phase2b.py")).read().split('\nasync def main(')[0])
# Heute dran: the new-word card hides the translation first; "Kannte ich schon" is a real pre-test (typing, German -> foreign word).
async def m():
    async with async_playwright() as p:
        b = await p.chromium.launch(**LAUNCH)
        ctx, pg, errs = await newpage(b, lrs=False)
        await pg.click('#todaybtn'); await pg.wait_for_timeout(400)
        ok('P1 Karte "Neues Wort" zeigt die Übersetzung nicht', await pg.locator('#q.intro').count() == 1 and await pg.locator('#q .back').count() == 0 and await pg.locator('#introShow').count() == 1 and await pg.locator('#introQuick').count() == 1)
        await pg.click('#introShow'); await pg.wait_for_timeout(150)
        ok('P2 nach "Übersetzung zeigen": Übersetzung und "Weiter"', await pg.locator('#q .back').count() == 1 and await pg.locator('#introNext').count() == 1 and await pg.locator('#introQuick').count() == 0)
        await pg.click('#introNext'); await pg.wait_for_timeout(300)
        ok('P3 danach Frage zum neuen Wort', await pg.locator('#q[data-neu]').count() == 1 and await pg.locator('#q.intro').count() == 0)
        # next new word: pre-test without looking
        await pg.click('#q .opt >> nth=0'); await pg.wait_for_timeout(400)
        for _ in range(8):   # a wrong answer waits for "Weiter", a right one moves on by itself
            if await pg.locator('#introQuick').count(): break
            if await pg.locator('#nx').count(): await pg.click('#nx')
            await pg.wait_for_timeout(600)
        if await pg.locator('#introQuick').count():
            await pg.click('#introQuick'); await pg.wait_for_timeout(400)
            ok('P4 "Kannte ich schon": Tippfrage nach dem deutschen Wort', await pg.locator('#q #ti').count() == 1 and await pg.locator('#q[data-neu]').count() == 1)
        else:
            ok('P4 zweite Karte erreicht', False, await pg.inner_text('main'))
        ok('Z keine JS-Fehler', not errs, errs[:2])
        await b.close()
    print('\n'.join(res))
asyncio.run(m())
