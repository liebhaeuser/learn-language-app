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
async def titles(pg): return [t.strip() for t in await pg.locator('.chhead h3').all_inner_texts()]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(**LAUNCH)
    ctx=await b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    pg=await ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.route('**/*',lambda r:r.abort() if not r.request.url.startswith('http://127.0.0.1') else r.continue_())
    await pg.goto('http://127.0.0.1:8765/'); await pg.wait_for_timeout(700); await _welcome(pg)
    await pg.goto('http://127.0.0.1:8765/#words'); await pg.wait_for_timeout(400)
    t0=await titles(pg); ok('2 Kapitel', len(t0)==2, t0)
    ok('oben-Knopf beim ersten deaktiviert', await pg.locator('.chhead >> nth=0 >> button[aria-label$="nach oben"]').is_disabled())
    # neues Kapitel
    await pg.fill('#addchap input','Unité 3 · Au collège'); await pg.click('#addchap button'); await pg.wait_for_timeout(200)
    t1=await titles(pg); ok('Kapitel angelegt', t1[-1]=='Unité 3 · Au collège', t1)
    # nach oben verschieben (2x)
    for _ in range(2):
      await pg.locator('.chhead:has-text("Unité 3") button[aria-label$="nach oben"]').click(); await pg.wait_for_timeout(100)
    t2=await titles(pg); ok('Verschoben an Position 1', t2[0].startswith('Unité 3'), t2)
    # Home zeigt neue Reihenfolge
    await pg.click('.brand'); await pg.wait_for_timeout(200)
    hc=[x.split('\n')[0] for x in await pg.locator('.ch .chh b').all_inner_texts()]
    ok('Startseite: neue Reihenfolge', hc[0].startswith('Unité 3'), hc)
    await pg.goto('http://127.0.0.1:8765/#words'); await pg.wait_for_timeout(300)
    # umbenennen
    await pg.locator('.chhead:has-text("Unité 1") button[aria-label$="umbenennen"]').click()
    await pg.fill('.chedit input','Unité 1 · Salut !'); await pg.click('.chedit button:has-text("Speichern")'); await pg.wait_for_timeout(150)
    ok('umbenannt', 'Unité 1 · Salut !' in await titles(pg), await titles(pg))
    # leeres Kapitel löschen ohne Rückfrage
    await pg.locator('.chhead:has-text("Unité 3") button[aria-label$="löschen"]').click(); await pg.wait_for_timeout(150)
    ok('leeres Kapitel ohne Rückfrage gelöscht', await pg.locator('.modal').count()==0 and len(await titles(pg))==2)
    await pg.click('.toast button:has-text("Rückgängig")'); await pg.wait_for_timeout(150)
    ok('Rückgängig', len(await titles(pg))==3 and (await titles(pg))[0].startswith('Unité 3'), await titles(pg))
    # volles Kapitel löschen mit Rückfrage
    await pg.locator('.chhead:has-text("Unité 2") button[aria-label$="löschen"]').click(); await pg.wait_for_timeout(150)
    ok('volles Kapitel fragt', await pg.locator('.modal').count()==1)
    await pg.click('.modal button:has-text("Löschen")'); await pg.wait_for_timeout(150)
    ok('gelöscht', not any('Unité 2' in t for t in await titles(pg)))
    # Lern-Einstellungen: Kapitel-Chips aktuell
    await pg.goto('http://127.0.0.1:8765/#setup'); await pg.wait_for_timeout(300)
    st=await pg.inner_text('main'); ok('Lernen-Seite ohne gelöschtes Kapitel', 'Unité 2' not in st and 'Salut' in st)
    # Persistenz
    await pg.wait_for_timeout(400); await pg.goto('http://127.0.0.1:8765/#words'); await pg.reload(); await pg.wait_for_timeout(700)
    ok('Persistenz', await titles(pg)==['Unité 3 · Au collège','Unité 1 · Salut !'], await titles(pg))
    # letztes Kapitel nicht löschbar
    await pg.locator('.chhead:has-text("Unité 3") button[aria-label$="löschen"]').click(); await pg.wait_for_timeout(150)
    ok('kein Löschen-Knopf beim letzten Kapitel', await pg.locator('.chhead button[aria-label$="löschen"]').count()==0)
    await pg.screenshot(path=os.path.join(OUT, "chap.png"))
    ok('keine JS-Fehler', not errs, errs[:3])
    await b.close()
  print('\n'.join(res))
asyncio.run(main())
