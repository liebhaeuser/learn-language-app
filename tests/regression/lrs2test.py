import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rt import *
import asyncio
exec(open(os.path.join(HERE, "phase2b.py")).read().split('\nasync def main(')[0])
# Reading help (LRS): offer the simple start page, no minutes on the start page, calm text for locked games.
async def m():
    async with async_playwright() as p:
        b = await p.chromium.launch(**LAUNCH)
        ctx, pg, errs = await newpage(b, lrs=True)
        ok('R1 Angebot "einfachere Startseite"', await pg.locator('#simplehint').count() == 1)
        ok('R2 keine Minutenangabe auf der Startseite', 'Min.' not in await pg.inner_text('#today'), (await pg.inner_text('#today'))[:200])
        await pg.click('.tabs [data-tab=games]'); await pg.wait_for_timeout(300)
        t = await pg.inner_text('main')
        ok('R3 gesperrte Spiele ohne Punktezahlen', 'ab 200 Punkten' not in t and 'Noch nicht frei' in t, t[-150:].replace('\n', ' '))
        await pg.click('.tabs [data-tab=home]'); await pg.wait_for_timeout(300)
        await pg.click('#simpleyes'); await pg.wait_for_timeout(400)
        ok('R4 "Ja, einfacher": drei große Kacheln', await pg.locator('#kid-learn').count() == 1 and await pg.locator('#simplehint').count() == 0)
        ok('Z keine JS-Fehler', not errs, errs[:2])
        await b.close()
    print('\n'.join(res))
asyncio.run(m())
