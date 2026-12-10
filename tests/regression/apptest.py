import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rt import *
import asyncio, re
from playwright.async_api import async_playwright
seed=open(os.path.join(REPO, "src/lib/seed.ts")).read()
M={}
for a,b in re.findall(r"\[\s*(\"[^\"]*\"|'[^']*')\s*,\s*('[^']*'|\"[^\"]*\")\s*\]",seed):
  a=a[1:-1]; b=b[1:-1]; M[a]=b; M[b]=a
async def _welcome(pg):
  try:
    await pg.wait_for_selector('main > *', timeout=15000)
    if await pg.locator('.welcome').count():
      await pg.locator('.wbook').first.click(); await pg.wait_for_timeout(150)
      await pg.click('.welcome button:has-text("Nein")'); await pg.wait_for_timeout(150)
  except Exception: pass

res=[]
def ok(n,c,x=''): res.append(('PASS' if c else 'FAIL')+' '+n+(' '+str(x) if x!='' else ''))
async def answer(pg,correct=True):
  await skip_intro(pg)
  if await pg.locator('#q .acts button:has-text("Umdrehen")').count():
    await pg.click('#q .acts button:has-text("Umdrehen")'); await pg.click('#q button:has-text("Gewusst")' if correct else '#q button:has-text("Nicht gewusst")'); return
  ask=(await pg.inner_text('.ask')).strip(); sol=M.get(ask)
  if await pg.locator('.opt').count():
    o=pg.locator('.opt')
    for j in range(await o.count()):
      t=(await o.nth(j).inner_text()).strip()
      if (t==sol)==correct: await o.nth(j).click(); return
    await o.first.click(); return
  if await pg.locator('#ti').count():
    await pg.fill('#ti',(sol if correct else 'xyz') or 'x'); await pg.click('#q form button'); return
  rem=(sol or '').replace(' ?','?')
  if not correct:
    n=await pg.locator('#pool .tok').count()
    for j in range(n): await pg.locator('#pool .tok:not(.used)').last.click()
    await pg.click('#bc'); return
  for _ in range(30):
    if not rem: break
    t=pg.locator('#pool .tok:not(.used)'); hit=False
    for j in range(await t.count()):
      s=(await t.nth(j).inner_text()).strip()
      if rem.startswith(s): await t.nth(j).click(); rem=rem[len(s):].lstrip(); hit=True; break
    if not hit: break
  await pg.click('#bc')
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(**LAUNCH)
    ctx=await b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    pg=await ctx.new_page(); errs=[]
    async def _dlg(d):
      import re as _re
      m=_re.search(r'(\d+) × (\d+)', d.message)
      await d.accept(str(int(m.group(1))*int(m.group(2))) if m else '')
    pg.on('dialog', lambda d: asyncio.ensure_future(_dlg(d)))
    pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.route('**/*',lambda r:r.abort() if not r.request.url.startswith('http://127.0.0.1') else r.continue_())
    await pg.clock.install()
    await pg.route(re.compile(r'/\.vite/deps/(three|tesseract)'), lambda r: r.abort())
    await pg.goto('http://127.0.0.1:8765/'); await pg.wait_for_timeout(600); await _welcome(pg)
    await pg.click('.hero button:has-text("Weiterlernen")'); ok('Weiterlernen startet', await pg.locator('#q').count()==1)
    pts0=int(await pg.inner_text('#ptsN'))
    for k in range(6):
      await answer(pg,True); await pg.clock.run_for(4500); await pg.wait_for_timeout(60)
      if await pg.locator('#nx').count(): await pg.click('#nx')
    pts1=int(await pg.inner_text('#ptsN')); ok('Punkte nach 6 richtigen', pts1>pts0, pts1-pts0)
    await pg.click('.brand'); ok('Logo fragt', await pg.locator('.modal').count()==1)
    await pg.click('.modal button:has-text("Weiterlernen")'); ok('Weiterlernen schließt Rückfrage', await pg.locator('.modal').count()==0 and await pg.locator('#q').count()==1)
    await pg.go_back(); await pg.wait_for_timeout(150); ok('Zurück fragt', await pg.locator('.modal').count()==1)
    await pg.click('.modal button:has-text("Weiterlernen")')
    # reload keeps question
    q1=await pg.inner_text('.ask'); await pg.reload(); await pg.wait_for_timeout(600); q2=await pg.inner_text('.ask') if await pg.locator('.ask').count() else 'NONE'
    ok('Neuladen: gleiche Frage', q1==q2, q1.strip()+' / '+q2.strip())
    # wrong answer + time end
    await answer(pg,False); await pg.wait_for_timeout(100)
    await pg.clock.run_for(400000); await pg.wait_for_timeout(300)
    fb=await pg.inner_text('#fb') if await pg.locator('#fb').count() else 'NOFB'
    ok('Zeitende: Rückmeldung bleibt, Knopf Ergebnis', 'Ergebnis' in fb, fb.replace('\n',' | '))
    if await pg.locator('#nx').count(): await pg.click('#nx')
    await pg.wait_for_timeout(200); t=await pg.inner_text('main'); ok('Zeit um, aber kein Bonus bei zu wenig Antworten', 'Zeit um' in t and '20 Bonuspunkte' not in t, t[:80].replace('\n',' '))
    if await pg.locator('button:has-text("Fehler wiederholen")').count():
      await pg.click('button:has-text("Fehler wiederholen")'); await pg.wait_for_timeout(100)
      ok('Wiederholung: übrig', 'übrig' in await pg.inner_text('#tleft'))
      for k in range(10):
        if await pg.locator('#q').count()==0: break
        await answer(pg,True); await pg.clock.run_for(4500); await pg.wait_for_timeout(60)
        if await pg.locator('#nx').count() and await pg.locator('#q').count(): await pg.click('#nx')
      ok('Wiederholung geschafft', 'Wiederholung geschafft' in await pg.inner_text('main'))
    # setup persistence
    await pg.click('.tabs [data-tab=more]'); await pg.click('#more-setup'); await pg.click('.chip:has-text("2 Min.")'); await pg.click('.chip.mode:has-text("Multiple Choice")')
    await pg.clock.run_for(1000); await pg.wait_for_timeout(200); await pg.reload(); await pg.wait_for_timeout(600); await pg.click('.tabs [data-tab=home]')
    ok('Einstellungen gemerkt (IndexedDB)', '2 Min. · Multiple Choice' in await pg.inner_text('.hero'), await pg.inner_text('.hero .sub'))
    # words: add/delete/undo, chapter
    await pg.click('.tabs [data-tab=words]')
    f=pg.locator('section.card form.add >> nth=0')
    await f.locator('input[name=term]').fill('la fenêtre'); await f.locator('input[name=tr]').fill('das Fenster'); await f.locator('button').click(); await pg.wait_for_timeout(100)
    ok('Vokabel hinzugefügt', 'la fenêtre' in await pg.inner_text('main'))
    await pg.locator('li:has-text("la fenêtre") .del').click(); ok('gelöscht', 'la fenêtre' not in await pg.inner_text('.wl'))
    await pg.click('.toast .tbtn'); await pg.wait_for_timeout(100); ok('Rückgängig', 'la fenêtre' in await pg.inner_text('main'))
    # paste scan
    await pg.click('button:has-text("Text einfügen")'); await pg.fill('#pasteform textarea','la porte - die Tür\nle livre = das Buch\nbonjour - hallo')
    await pg.click('#pasteform button'); await pg.wait_for_timeout(150)
    ok('Prüfansicht', await pg.locator('.srow').count()==3)
    ok('Duplikat in Prüfansicht markiert + abgehakt', 'schon im Buch' in await pg.inner_text('#srows') and not await pg.locator('.srow >> nth=2 >> input[type=checkbox]').is_checked())
    ok('Zähler ohne Duplikat', '2 Vokabeln' in await pg.inner_text('#scapply'), await pg.inner_text('#scapply'))
    await pg.click('#scapply'); await pg.wait_for_timeout(200)
    ok('Übernommen', '2 Vokabeln übernommen' in await pg.inner_text('.toast'), await pg.inner_text('.toast'))
    # photo scan offline -> error
    import base64; open(os.path.join(OUT, "t.png"),'wb').write(base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='))
    await pg.set_input_files('#scanf2',os.path.join(OUT, "t.png")); await pg.wait_for_timeout(800)
    ok('Foto offline: Fehlermeldung', 'nicht geklappt' in await pg.inner_text('main'))
    ok('Fehler: kein Rohtext', 'stub' not in (await pg.inner_text('main')).lower())
    await pg.click('button:has-text("Stattdessen Text einfügen")'); await pg.wait_for_timeout(200)
    ok('Text-einfügen-Feld offen', await pg.locator('#pasteform textarea').count()==1)
    # games unlock + stub error
    await pg.click('.gear'); ok('Spiele-Freischaltung ohne Elternbereich versteckt', await pg.locator('.card button:has-text("alle Spiele freischalten")').count()==0)
    await parent_unlock(pg); await pg.click('.card button:has-text("alle Spiele freischalten")')
    await pg.click('.tabs [data-tab=games]'); ok('5 Spiele spielbar (Vokabel-Jagd ausgeblendet)', await pg.locator('.game button:has-text("Spielen")').count()==5 and await pg.locator('.game:has-text("Vokabel-Jagd")').count()==0)
    await pg.locator('.game button:has-text("Spielen")').nth(1).click(); await pg.wait_for_timeout(500)
    ok('Spiel ohne 3D-Bibliothek: Hinweis', 'nicht geladen werden' in await pg.inner_text('main'))
    await pg.click('button:has-text("Beenden")'); await pg.wait_for_timeout(200); ok('Zurück zu Spielen', await pg.locator('.games').count()==1)
    ok('keine JS-Fehler', not errs, errs[:3])
    await b.close()
try: asyncio.run(main())
finally: print('\n'.join(res))
