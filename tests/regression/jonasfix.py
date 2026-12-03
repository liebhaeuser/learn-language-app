import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rt import *
import asyncio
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
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(**LAUNCH)
    ctx=await b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    pg=await ctx.new_page(); errs=[]; dialogs=[]
    async def dlg(d):
      dialogs.append(d.message); await d.accept('1')   # wrong answer
    pg.on('dialog', lambda d: asyncio.ensure_future(dlg(d)))
    pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.route('**/*',lambda r:r.abort() if not r.request.url.startswith('http://127.0.0.1') else r.continue_())
    await pg.goto('http://127.0.0.1:8765/'); await pg.wait_for_timeout(700); await _welcome(pg)
    # override gives no points
    await pg.goto('http://127.0.0.1:8765/#setup'); await pg.wait_for_timeout(300)
    await pg.click('.chip.mode:has-text("Eintippen")'); await pg.click('button:has-text("Los geht")'); await pg.wait_for_timeout(300)
    p0=int(await pg.inner_text('#ptsN'))
    for k in range(5):
      await pg.fill('#ti','x'); await pg.click('.tf button'); await pg.wait_for_timeout(150)
      await pg.click('#ovr'); await pg.wait_for_timeout(100)
      await pg.click('#nx'); await pg.wait_for_timeout(150)
    p1=int(await pg.inner_text('#ptsN')); ok('"x" + Ich hatte recht: keine Punkte', p1==p0, p1-p0)
    await pg.click('.runtop button:has-text("Beenden")'); await pg.click('.modal button:has-text("Beenden")'); await pg.wait_for_timeout(300)
    # those wrong-then-overridden answers are not hard words; now produce real mistakes
    await pg.goto('http://127.0.0.1:8765/#setup'); await pg.wait_for_timeout(300)
    await pg.click('.chip.mode:has-text("Eintippen")'); await pg.click('button:has-text("Los geht")'); await pg.wait_for_timeout(300)
    for k in range(6):
      await pg.fill('#ti','zzz'); await pg.click('.tf button'); await pg.wait_for_timeout(150)
      await pg.click('#nx'); await pg.wait_for_timeout(150)
    await pg.click('.runtop button:has-text("Beenden")'); await pg.click('.modal button:has-text("Beenden")'); await pg.wait_for_timeout(300)
    await pg.click('.brand'); await pg.wait_for_timeout(300)
    if await pg.locator('.modal').count(): await pg.click('.modal button:has-text("Beenden")')
    hard=await pg.locator('.card.hard').count(); ok('Karte "Schwierige Wörter" auf Startseite', hard==1)
    if hard:
      txt=await pg.inner_text('.card.hard'); ok('zeigt Fehlerzahl', '×' in txt, txt.split('\n')[:3])
      await pg.click('.card.hard button.btn:not(.ico)'); await pg.wait_for_timeout(300)
      ok('Üben startet Wiederholung', await pg.locator('#q').count()==1 and 'übrig' in await pg.inner_text('main'))
      ok('Wiederholung ohne Karteikarte', await pg.locator('#q button:has-text("Umdrehen")').count()==0)
      await pg.screenshot(path=os.path.join(OUT, "hard_run.png"))
      await pg.click('.runtop button:has-text("Beenden")'); await pg.wait_for_timeout(200)
      if await pg.locator('.modal').count(): await pg.click('.modal button:has-text("Beenden")')
      await pg.click('.brand'); await pg.wait_for_timeout(300)
      await pg.screenshot(path=os.path.join(OUT, "hard_home.png"), full_page=True)
      await pg.goto('http://127.0.0.1:8765/#words'); await pg.wait_for_timeout(300)
      ok('Vokabelliste markiert schwierige', 'schwierig ·' in await pg.inner_text('main'))
    # flash: no streak bonus
    await pg.goto('http://127.0.0.1:8765/#setup'); await pg.wait_for_timeout(300)
    await pg.click('.chip.mode:has-text("Karteikarten")'); await pg.click('button:has-text("Los geht")'); await pg.wait_for_timeout(300)
    p2=int(await pg.inner_text('#ptsN'))
    for k in range(10):
      if not await pg.locator('#q button:has-text("Umdrehen")').count(): break
      await pg.click('#q button:has-text("Umdrehen")'); await pg.click('#q button:has-text("Gewusst")'); await advance(pg)
    p3=int(await pg.inner_text('#ptsN')); ok('Karteikarten: 1 Punkt, kein Serienbonus', p3-p2==10, p3-p2)
    # points survive a quick reload
    await pg.reload(); await pg.wait_for_timeout(50); await pg.reload(); await pg.wait_for_timeout(700)
    p4=int(await pg.inner_text('#ptsN')); ok('Punkte nach schnellem Neuladen erhalten', p4==p3, (p3,p4))
    # parent gate: wrong answer -> nothing unlocked
    await pg.click('.runtop button:has-text("Beenden")'); await pg.click('.modal button:has-text("Beenden")'); await pg.wait_for_timeout(300)
    await pg.click('.tabs [data-tab=games]'); await pg.wait_for_timeout(300)
    print('GAMES PAGE:', (await pg.inner_text('main'))[-300:].replace('\n',' | '))
    await pg.click('button:has-text("alle Spiele freischalten")', timeout=5000); await pg.wait_for_timeout(300)
    ok('Eltern-Rechenaufgabe gestellt', dialogs and '×' in dialogs[-1], dialogs[-1:] )
    ok('falsche Lösung schaltet nicht frei', await pg.locator('.game.locked').count()>0)
    ok('keine JS-Fehler', not errs, errs[:3])
    await b.close()
  print('\n'.join(res))
try: asyncio.run(main())
finally: print('\n'.join(res))
