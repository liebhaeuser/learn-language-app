import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rt import *
import asyncio
exec(open(os.path.join(HERE, "phase2b.py")).read().split('\nasync def main(')[0])
async def m():
    async with async_playwright() as p:
        b = await p.chromium.launch(**LAUNCH)
        ctx, pg, errs = await newpage(b, lrs=True)
        # free session, mix: sometimes tiles for words; force by choosing Eintippen and tapping "Leichter machen"
        await setup(pg, mode='Eintippen')
        await pg.wait_for_timeout(300)
        ok('E1 Eintippen: Knopf "Leichter machen" vorhanden', await pg.locator('#easier').count() == 1)
        ask = (await pg.inner_text('.ask')).strip().split('\n')[0].strip()
        await pg.click('#easier'); await pg.wait_for_timeout(200)
        single = ' ' not in DIC.get(ask, 'x y')
        ok('E2 danach Kacheln, kein Eingabefeld', await pg.locator('#pool .tok').count() >= 2 and await pg.locator('#ti').count() == 0 and (not single or await pg.locator('#pool .tok.l').count() >= 2), (ask, single, await pg.locator('#pool .tok.l').count()))
        ok('E3 Beschriftung', ('Buchstaben' in await pg.inner_text('#q .mode')) == single, (await pg.inner_text('#q .mode')).replace('\n',' '))
        n_before = int(await pg.inner_text('#ptsN'))
        r = await solve(pg); await pg.wait_for_timeout(200)
        ok('E4 richtig gebaut zählt als richtig', await pg.locator('.fb.ok').count() == 1, r)
        await pg.reload(); await pg.wait_for_timeout(600)
        ok('E5 Z kein JS-Fehler', not errs, errs[:2])
        # no lrs: no easier button
        ctx2, pg2, errs2 = await newpage(b, lrs=False)
        await setup(pg2, mode='Eintippen')
        ok('E6 ohne LRS kein Knopf', await pg2.locator('#easier').count() == 0)
        print('\n'.join(res)); print(sum(r.startswith('FAIL') for r in res), 'FAIL of', len(res))
asyncio.run(m())
