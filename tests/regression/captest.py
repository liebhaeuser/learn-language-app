import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rt import *
import asyncio
exec(open(os.path.join(HERE, "phase2b.py")).read().split('\nasync def main(')[0])
async def m():
    async with async_playwright() as p:
        b = await p.chromium.launch(**LAUNCH)
        ctx, pg, errs = await newpage(b, lrs=False)
        p0 = int(await pg.inner_text('#ptsN')); gains=[]
        for r in range(9):
            await setup(pg, mode='Eintippen', mins='20 Fragen')
            before = int(await pg.inner_text('#ptsN'))
            await run_all(pg, maxn=25)
            await pg.wait_for_timeout(200)
            gains.append(int(await pg.inner_text('#ptsN')) - before)
            await pg.goto(BASE+'#home'); await pg.wait_for_timeout(250)
        print('gains', gains, 'sum', sum(gains))
        ok('P1 Tageslimit: Summe <= 450 + 2 Boni + Serienbonus-Rest', sum(gains) <= 520, sum(gains))
        ok('P2 spätere Runden bringen 0', gains[-1] == 0 and gains[-2] == 0, gains[-3:])
        # trivial entries
        await pg.goto(BASE+'#books'); await pg.wait_for_timeout(300)
        ok('Z keine JS-Fehler', not errs, errs[:2])
        await b.close()
    print('\n'.join(res))
asyncio.run(m())
