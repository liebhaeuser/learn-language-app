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
    pg=await ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.route('**/*',lambda r:r.abort() if not r.request.url.startswith('http://127.0.0.1') else r.continue_())
    await pg.goto('http://127.0.0.1:8765/'); await pg.wait_for_timeout(700); await _welcome(pg)
    ok('Buchleiste hat Verwalten-Knopf', await pg.locator('.books .seg.more').count()==1)
    await pg.click('.books .seg.more'); await pg.wait_for_timeout(200)
    ok('Bücher-Seite', 'Bücher' in await pg.inner_text('h2'))
    ok('2 Bücher gelistet', await pg.locator('.bookc').count()==2)
    # neues Buch
    for i,(t,l) in enumerate([('way2go! 6','en'),('Découvertes 2','fr'),('English Extra','en')]):
      if i>0: await pg.goto('http://127.0.0.1:8765/#books'); await pg.wait_for_timeout(300)
      await pg.fill('.newbook input >> nth=0', t); await pg.select_option('.newbook select', l)
      await pg.click('.newbook button'); await pg.wait_for_timeout(300)
      ok('Neues Buch → Vokabeln: '+t, t in (await pg.inner_text('h2')).replace('\u00a0', ' '))
    # Duplikat
    await pg.goto('http://127.0.0.1:8765/#books'); await pg.wait_for_timeout(300)
    await pg.fill('.newbook input >> nth=0', 'WAY2GO! 6'); await pg.click('.newbook button'); await pg.wait_for_timeout(200)
    ok('Duplikat abgelehnt', await pg.locator('.bookc').count()==5)
    # Vokabel im neuen Buch hinzufügen
    await pg.click('.bookc:has-text("English Extra") button:has-text("Vokabeln")'); await pg.wait_for_timeout(200)
    await pg.fill('form.add input[name=term]','the dragon'); await pg.fill('form.add input[name=tr]','der Drache'); await pg.click('form.add button:has-text("Hinzufügen")'); await pg.wait_for_timeout(200)
    ok('Vokabel im neuen Buch', 'the dragon' in await pg.inner_text('.wl'))
    # Home zeigt aktives Buch, Leiste scrollt
    await pg.click('.brand'); await pg.wait_for_timeout(300)
    ok('Home: aktives Buch', 'English Extra' in await pg.inner_text('.hero h1'))
    ok('Leiste: 5 Bücher + Verwalten', await pg.locator('.books .seg').count()==6)
    sw=await pg.evaluate("()=>{const e=document.querySelector('.books');return [e.scrollWidth,e.clientWidth,document.documentElement.scrollWidth]}")
    ok('Leiste scrollt, Seite nicht breiter', sw[0]>sw[1] and sw[2]<=390, sw)
    # Umbenennen
    await pg.goto('http://127.0.0.1:8765/#books'); await pg.wait_for_timeout(300)
    await pg.click('.bookc:has-text("Découvertes 2") button:has-text("Umbenennen")')
    await pg.fill('.bookc form input','Découvertes 2 (Ö)'); await pg.click('.bookc form button:has-text("Speichern")'); await pg.wait_for_timeout(200)
    ok('Umbenannt', await pg.locator('.bookc:has-text("Découvertes 2 (Ö)")').count()==1)
    # Löschen aktives Buch + Rückgängig
    await pg.click('.bookc:has-text("English Extra") button:has-text("Löschen")'); await pg.wait_for_timeout(150)
    ok('Löschen fragt', await pg.locator('.modal').count()==1)
    await pg.click('.modal button:has-text("Löschen")'); await pg.wait_for_timeout(200)
    ok('Gelöscht', await pg.locator('.bookc').count()==4)
    act=await pg.inner_text('.bookc.on b'); ok('anderes Buch aktiv', act!='English Extra', act)
    await pg.click('.toast button:has-text("Rückgängig")'); await pg.wait_for_timeout(200)
    ok('Rückgängig stellt wieder her (inkl. Vokabel, aktiv)', await pg.locator('.bookc').count()==5 and 'English Extra' in await pg.inner_text('.bookc.on'))
    # Persistenz
    await pg.wait_for_timeout(500); await pg.reload(); await pg.wait_for_timeout(700)
    ok('Neuladen bleibt auf Bücher-Seite', 'Bücher' in await pg.inner_text('h2'))
    ok('Persistenz 5 Bücher', await pg.locator('.bookc').count()==5)
    # Lernen im Buch mit 1 Vokabel
    await pg.click('.bookc.on button:has-text("Lernen")'); await pg.wait_for_timeout(200)
    await pg.click('.hero button:has-text("Weiterlernen")'); await pg.wait_for_timeout(300)
    ok('Lernen startet im neuen Buch', await pg.locator('#q').count()==1)
    await pg.click('.brand'); await pg.wait_for_timeout(150)
    if await pg.locator('.modal').count(): await pg.click('.modal button:has-text("Beenden")'); await pg.wait_for_timeout(200)
    # bis auf eins löschen
    await pg.goto('http://127.0.0.1:8765/#books'); await pg.wait_for_timeout(300)
    for _ in range(6):
      n=await pg.locator('.bookc button:has-text("Löschen")').count()
      if n==0: break
      await pg.locator('.bookc button:has-text("Löschen")').first.click(); await pg.click('.modal button:has-text("Löschen")'); await pg.wait_for_timeout(150)
    ok('letztes Buch nicht löschbar', await pg.locator('.bookc').count()==1 and await pg.locator('.bookc button:has-text("Löschen")').count()==0)
    print('LAST CARD:', (await pg.inner_text('.booklist')).replace(chr(10),' | '))
    await pg.click('.bookc button:has-text("Lernen"), .bookc button:has-text("Öffnen")', timeout=5000); await pg.wait_for_timeout(300)
    ok('Home mit letztem Buch ok', await pg.locator('.hero h1').count()==1)
    await pg.screenshot(path=os.path.join(OUT, "books_home.png"))
    await pg.goto('http://127.0.0.1:8765/#books'); await pg.wait_for_timeout(300); await pg.screenshot(path=os.path.join(OUT, "books_page.png"), full_page=True)
    ok('keine JS-Fehler', not errs, errs[:3])
    await b.close()
  print('\n'.join(res))
asyncio.run(main())
