import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rt import *
import asyncio, re
from playwright.async_api import async_playwright
async def _welcome(pg):
  try:
    await pg.wait_for_selector('main > *', timeout=15000)
    if await pg.locator('.welcome').count():
      await pg.locator('.wbook').first.click(); await pg.wait_for_timeout(150)
      await pg.click('.welcome button:has-text("Nein")'); await pg.wait_for_timeout(150)
  except Exception: pass

res=[]
def ok(n,c,x=''): res.append(('PASS' if c else 'FAIL')+' '+n+(' '+str(x) if x!='' else ''))
async def levels(pg):
  return await pg.evaluate("""()=>new Promise(r=>{const q=indexedDB.open('vokabeltraining');q.onsuccess=()=>{const t=q.result.transaction('kv').objectStore('kv').get('data');t.onsuccess=()=>{const d=t.result;const b=d.books.find(x=>x.id===d.bookId);r(b.chapters.flatMap(c=>c.items).map(i=>i.level||0))}}})""")
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(**LAUNCH)
    ctx=await b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    pg=await ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.route('**/*',lambda r:r.abort() if not r.request.url.startswith('http://127.0.0.1') else r.continue_())
    await pg.goto('http://127.0.0.1:8765/'); await pg.wait_for_timeout(700); await _welcome(pg)
    # flash: max 15 per round
    await pg.goto('http://127.0.0.1:8765/#setup'); await pg.wait_for_timeout(300)
    await pg.click('.chip.mode:has-text("Karteikarten")'); await pg.click('button:has-text("Los geht")'); await pg.wait_for_timeout(300)
    p0=int(await pg.inner_text('#ptsN'))
    steps=[]; pp=p0
    for k in range(22):
      if not await pg.locator('#q button:has-text("Umdrehen")').count(): steps.append('stop:'+(await pg.inner_text('main'))[:40].replace(chr(10),' ')); break
      await pg.click('#q button:has-text("Umdrehen")'); await pg.click('#q button:has-text("Gewusst")'); await pg.wait_for_timeout(150)
      pn=int(await pg.inner_text('#ptsN')); steps.append(pn-pp); pp=pn; await advance(pg)
    p1=int(await pg.inner_text('#ptsN')); ok('Karteikarten: höchstens 15 Punkte pro Runde', p1-p0==15, (p1-p0, steps))
    lv=await levels(pg); ok('Karteikarten: höchstens Stufe 1 an einem Tag (max +1/Tag)', max(lv)<=1, max(lv))
    await pg.click('.runtop button:has-text("Beenden")'); await pg.click('.modal button:has-text("Beenden")'); await pg.wait_for_timeout(300)
    r=await pg.inner_text('main'); ok('kein Zeitbonus für Karteikarten-Runde', '20 Bonuspunkte' not in r)
    # games page shows new thresholds
    await pg.click('.tabs [data-tab=games]'); await pg.wait_for_timeout(300)
    t=await pg.inner_text('main'); ok('Freischaltung 200/500/800/1200/2400', 'ab 800 Punkten' in t and 'ab 2400 Punkten' in t, t[-200:].replace('\n',' '))
    ok('Hinweis Spielpunkte-Limit', 'höchstens 30 Punkte pro Tag' in t)
    ok('keine JS-Fehler', not errs, errs[:3])
    await b.close()
  print('\n'.join(res))
asyncio.run(main())
