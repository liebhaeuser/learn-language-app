import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rt import *
# 0.3.39: leaving a scan asks, second meaning can be imported, time-box bonus survives "Beenden", old data can be saved.
import asyncio
from playwright.async_api import async_playwright
res=[]
def ok(n,c,x=''): res.append(('PASS' if c else 'FAIL')+' '+n+(' '+str(x) if x!='' else ''))
async def paste(pg,text):
  await pg.click('[data-tab=words]'); await pg.click('button:has-text("Text einfügen")')
  await pg.fill('#pasteform textarea',text); await pg.click('#pasteform button'); await pg.wait_for_selector('.srow')
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(**LAUNCH)
    pg=await (await b.new_context(viewport={'width':390,'height':844},has_touch=True)).new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.route('**/*',lambda r:r.abort() if not r.request.url.startswith('http://127.0.0.1') else r.continue_())
    await pg.clock.install()
    await pg.goto(BASE); await pg.wait_for_selector('.welcome')
    await pg.locator('.wbook:has-text("Shots")').click(); await pg.click('.welcome button:has-text("Nein")')
    await paste(pg,'brother - der Ordensbruder')
    ok('zweite Bedeutung: nicht angehakt, mit Hinweis', not await pg.is_checked('.srow input[type=checkbox]') and 'zweite Bedeutung' in await pg.inner_text('.srow'))
    await pg.click('[data-tab=games]'); ok('Verlassen fragt', await pg.locator('.modal').count()==1)
    await pg.click('.modal button:has-text("Weiter prüfen")'); ok('Zeilen bleiben', await pg.locator('.srow').count()==1)
    await pg.go_back(); await pg.wait_for_timeout(200); ok('Zurück fragt', await pg.locator('.modal').count()==1)
    await pg.click('.modal button:has-text("Weiter prüfen")')
    await pg.check('.srow input[type=checkbox]'); await pg.click('#scapply'); await pg.wait_for_timeout(200)
    ok('zweite Bedeutung übernommen', await pg.locator('.wl li:has-text("der Ordensbruder")').count()==1)
    await paste(pg,'sister - die Schwester')
    ok('gleiches Paar: übersprungen', 'schon im Buch' in await pg.inner_text('.srow'))
    await pg.click('[data-tab=games]'); await pg.click('.modal button:has-text("Verwerfen")')
    ok('Verwerfen geht zum Ziel', await pg.locator('h2:has-text("Spiele")').count()==1)

    # time box over, leaving with "Beenden" keeps the bonus
    await pg.click('[data-tab=home]'); await pg.click('.hero button:has-text("Weiterlernen")')
    for _ in range(40):
      await skip_intro(pg)
      if await pg.locator('.opt').count():
        right=await pg.evaluate("JSON.parse(localStorage.getItem('vokabel-run')).q.ans")
        await pg.locator('.opt', has_text=right).first.click()
      elif await pg.locator('#ti').count():
        await pg.fill('#ti','x'); await pg.click('#q form button')
      elif await pg.locator('#pool').count():
        while await pg.locator('#pool .tok:not(.used)').count(): await pg.locator('#pool .tok:not(.used)').first.click()
        await pg.click('#bc')
      await advance(pg)
      cn=await pg.evaluate("JSON.parse(localStorage.getItem('vokabel-run')||'{}').cn||0")
      if cn>=16: break
    await pg.clock.run_for(400000); await pg.wait_for_timeout(200)
    await pg.click('.runtop button:has-text("Beenden")')
    if await pg.locator('.modal').count(): await pg.click('.modal button:has-text("Beenden")')
    t=await pg.inner_text('main'); ok('Bonus bleibt bei Beenden nach Zeitende', '20 Bonuspunkte' in t, t[:100].replace('\n',' '))

    # reset keeps a copy that can be saved
    await pg.click('.gear'); await pg.click('button:has-text("Alles zurücksetzen …")'); await pg.click('.modal button:has-text("Zurücksetzen")')
    await pg.wait_for_selector('.welcome'); await pg.locator('.wbook').first.click(); await pg.click('.welcome button:has-text("Nein")')
    await pg.click('.gear'); await pg.wait_for_selector('#copy-data-before-restore')
    async with pg.expect_download() as dl: await pg.click('#copy-data-before-restore')
    f=await (await dl.value).path(); ok('Kopie enthält die alten Daten', 'der Ordensbruder' in open(f,encoding='utf-8').read())
    ok('keine Fehler', not errs, errs[:2])
    await b.close()
  print('\n'.join(res))
asyncio.run(main())
