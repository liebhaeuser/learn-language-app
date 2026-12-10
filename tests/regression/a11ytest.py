import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rt import *
import asyncio
exec(open(os.path.join(HERE, "phase2b.py")).read().split('\nasync def main(')[0])
# Accessibility basics: page title per screen, dialog labelled + background inert + focus returns, toast announced.
async def m():
    async with async_playwright() as p:
        b = await p.chromium.launch(**LAUNCH)
        ctx, pg, errs = await newpage(b, lrs=False)
        await pg.click('.tabs [data-tab=games]'); await pg.wait_for_timeout(300)
        ok('A1 Seitentitel passt zum Bildschirm', 'Spiele' in await pg.title(), await pg.title())
        ok('A2 Fokus auf dem Inhalt nach Seitenwechsel', await pg.evaluate("document.activeElement && document.activeElement.id") == 'main')
        await pg.click('.tabs [data-tab=more]'); await pg.wait_for_timeout(300)
        await pg.click('#more-settings'); await pg.wait_for_timeout(300)
        btn = pg.locator('button:has-text("Alles zurücksetzen")')
        if await btn.count() == 0: btn = pg.locator('.danger').first
        await btn.scroll_into_view_if_needed(); await btn.focus(); await btn.click(); await pg.wait_for_timeout(300)
        ok('A3 Dialog hat Beschriftung (aria-labelledby)', await pg.locator('.modal [role=dialog][aria-labelledby=dlgt]').count() == 1 and await pg.locator('#dlgt').count() == 1)
        ok('A4 Hintergrund gesperrt (inert)', await pg.evaluate("document.getElementById('main').inert === true && document.querySelector('nav.tabs').inert === true"))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        ok('A5 Dialog zu: Hintergrund wieder frei', await pg.locator('.modal').count() == 0 and await pg.evaluate("document.getElementById('main').inert === false"))
        ok('A6 Fokus zurück auf den Knopf', await pg.evaluate("document.activeElement && document.activeElement.className.includes('danger')"))
        ok('Z keine JS-Fehler', not errs, errs[:2])
        await b.close()
    print('\n'.join(res))
asyncio.run(m())
