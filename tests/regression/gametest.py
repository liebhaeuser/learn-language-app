import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rt import *
# Every shown mini game starts and ends without an error.
import asyncio
from playwright.async_api import async_playwright
res=[]
def ok(n,c,x=''): res.append(('PASS' if c else 'FAIL')+' '+n+(' '+str(x) if x!='' else ''))
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(**LAUNCH)
    pg=await (await b.new_context(viewport={'width':390,'height':844},has_touch=True)).new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.route('**/*',lambda r:r.abort() if not r.request.url.startswith('http://127.0.0.1') else r.continue_())
    await pg.goto(BASE); await pg.wait_for_selector('.welcome')
    await pg.locator('.wbook').first.click(); await pg.click('.welcome button:has-text("Nein")')
    await parent_unlock(pg)
    await pg.click('button:has-text("alle Spiele freischalten")')
    await pg.click('[data-tab=games]')
    n=await pg.locator('.game button:has-text("Spielen")').count(); ok('Spiele frei', n==5, n)
    for i in range(n):
      card=pg.locator('.game').nth(i); name=await card.locator('h3').inner_text()
      await card.locator('button:has-text("Spielen")').click()
      try:
        await pg.wait_for_selector('.gstage canvas', timeout=20000); await pg.wait_for_timeout(800)
        await pg.click('.runtop button:has-text("Beenden")')
        await pg.wait_for_selector('.gsum', timeout=5000); ok(name+': Start und Ende', True)
        await pg.click('.gsum button:has-text("Zu den Spielen")')
      except Exception as e:
        ok(name+': Start und Ende', False, str(e).splitlines()[0]); await pg.click('[data-tab=games]')
    ok('keine Fehler', not errs, errs[:2])
    await b.close()
  print('\n'.join(res))
asyncio.run(main())
