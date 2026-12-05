import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rt import *
import asyncio, re
from playwright.async_api import async_playwright
seed=open(os.path.join(REPO, "src/lib/seed.ts")).read()
M={}
for a,b in re.findall(r"\[\s*(\"[^\"]*\"|'[^']*')\s*,\s*('[^']*'|\"[^\"]*\")\s*\]",seed):
  a=a[1:-1]; b=b[1:-1]; M.setdefault(a,b); M.setdefault(b,a)
async def _welcome(pg):
  try:
    await pg.wait_for_selector('main > *', timeout=15000)
    if await pg.locator('.welcome').count():
      await pg.locator('.wbook').first.click(); await pg.wait_for_timeout(150)
      await pg.click('.welcome button:has-text("Nein")'); await pg.wait_for_timeout(150)
  except Exception: pass

res=[]
def ok(n,c,x=''): res.append(('PASS' if c else 'FAIL')+' '+n+(' '+str(x) if x!='' else ''))
def slip(w):
  # one realistic slip in the last word (drop a letter or double one)
  w=w.rstrip('.!? '); parts=w.split(' '); x=parts[-1]
  x = x[:-1] if len(x)>4 else x+x[-1]
  parts[-1]=x; return ' '.join(parts)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(**LAUNCH)
    ctx=await b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    pg=await ctx.new_page(); errs=[]; dialogs=[]
    async def dlg(d):
      dialogs.append(d.message); m=re.search(r'(\d+) × (\d+)', d.message)
      await d.accept(str(int(m.group(1))*int(m.group(2))) if m else '')
    pg.on('dialog', lambda d: asyncio.ensure_future(dlg(d)))
    pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.route('**/*',lambda r:r.abort() if not r.request.url.startswith('http://127.0.0.1') else r.continue_())
    await pg.goto('http://127.0.0.1:8765/'); await pg.wait_for_timeout(700); await _welcome(pg)
    # normal mode baseline: slip = almost (half points)
    await pg.goto('http://127.0.0.1:8765/#setup'); await pg.wait_for_timeout(300)
    await pg.click('.chip.mode:has-text("Eintippen")'); await pg.click('.chip:has-text("Deutsch →")'); await pg.click('button:has-text("Los geht")'); await pg.wait_for_timeout(300)
    async def type_slip():
      ask=(await pg.inner_text('.ask')).strip(); sol=M.get(ask,'')
      # one typo counts as "almost" only in answers longer than 4 letters: answer short ones correctly and go on
      for _ in range(12):
        if len(sol) > 4: break
        await pg.fill('#ti', sol); await pg.click('.tf button'); await pg.wait_for_timeout(200); await advance(pg)
        ask=(await pg.inner_text('.ask')).strip(); sol=M.get(ask,'')
      pb=int(await pg.inner_text('#ptsN'))
      await pg.fill('#ti', slip(sol) if sol else 'zzz'); await pg.click('.tf button'); await pg.wait_for_timeout(200)
      return sol, pb
    sol,p0=await type_slip(); p1=int(await pg.inner_text('#ptsN'))
    fb=await pg.inner_text('#fb'); ok('Normalmodus: Tippfehler = Fast richtig, halbe Punkte', 'Richtig ist' in fb and p1-p0 == 10, (sol, fb.split(chr(10))[0], p1-p0))
    await pg.click('.runtop button:has-text("Beenden")'); await pg.click('.modal button:has-text("Beenden")'); await pg.wait_for_timeout(300)
    # enable LRS
    await pg.click('.gear'); await pg.wait_for_timeout(200)
    await pg.locator('#lrs label:has-text("einschalten") input').check(); await pg.wait_for_timeout(200)
    ok('Einschalten ohne Rechenaufgabe', len(dialogs)==0)
    on=[await pg.locator('#lrs label:has-text("%s") input'%t).is_checked() for t in ['alles vorlesen','Uhr ausblenden','größere Abstände','ohne Prozent']]
    ok('Lese-/Hörhilfen an', all(on), on)
    ok('Bewertung noch aus', not await pg.locator('#lrs label:has-text("Bedeutung zählt") input').is_checked())
    ok('Abstände aktiv (body.lrs-read)', await pg.evaluate("document.body.classList.contains('lrs-read')"))
    ok('Bewertung ohne Elternbereich gesperrt', await pg.locator('#lrs label:has-text("Bedeutung zählt") input').is_disabled())
    ok('Kind-darf-Schalter ohne Elternbereich versteckt', await pg.locator('#lrs label:has-text("Kind darf")').count()==0)
    await parent_unlock(pg)
    await pg.locator('#lrs label:has-text("Bedeutung zählt") input').click(); await pg.wait_for_timeout(300)
    ok('Bewertung: keine Rechenaufgabe mehr', len(dialogs)==0)
    ok('Bewertung danach an', await pg.locator('#lrs label:has-text("Bedeutung zählt") input').is_checked())
    await pg.screenshot(path=os.path.join(OUT, "lrs_settings.png"), full_page=True)
    # run in LRS
    await pg.goto('http://127.0.0.1:8765/#setup'); await pg.wait_for_timeout(300)
    await pg.click('button:has-text("Los geht")'); await pg.wait_for_timeout(300)
    ok('Uhr ausgeblendet', await pg.locator('#tleft').count()==0)
    ok('Lautsprecher bei deutscher Frage', await pg.locator('.ask button').count()==1)
    sol,p2=await type_slip(); p3=int(await pg.inner_text('#ptsN'))
    fb=await pg.inner_text('#fb')
    ok('LRS: Tippfehler = richtig, volle Punkte', 'So schreibt man es' in fb and p3-p2>=20, (sol, p3-p2))
    ok('eigene Falschschreibung nicht gezeigt', 'Deine Antwort' not in fb)
    await pg.screenshot(path=os.path.join(OUT, "lrs_fb.png"))
    await pg.wait_for_timeout(2500)
    ok('kein automatisches Weiter', await pg.locator('#nx').count()==1)
    await pg.click('#nx'); await pg.wait_for_timeout(200)
    # wrong answer
    await pg.fill('#ti','qqqq'); await pg.click('.tf button'); await pg.wait_for_timeout(200)
    ok('Unsinn bleibt falsch', await pg.locator('#fb .fb.no').count() == 1)
    await pg.click('#nx'); await pg.wait_for_timeout(200)
    await pg.click('.runtop button:has-text("Beenden")'); await pg.click('.modal button:has-text("Beenden")'); await pg.wait_for_timeout(300)
    t=await pg.inner_text('main'); ok('Ergebnis ohne Prozent', 'gewusst' in t and 'üben wir noch' in t and '%' not in t.split('Punkte')[0], t[:90].replace(chr(10),' '))
    await pg.screenshot(path=os.path.join(OUT, "lrs_result.png"))
    # turning off resets everything
    await pg.click('.gear'); await pg.wait_for_timeout(200)
    await pg.locator('#lrs label:has-text("einschalten") input').uncheck(); await pg.wait_for_timeout(200)
    ok('Ausschalten: Abstände weg', not await pg.evaluate("document.body.classList.contains('lrs-read')"))
    await pg.goto('http://127.0.0.1:8765/#setup'); await pg.wait_for_timeout(300); await pg.click('button:has-text("Los geht")'); await pg.wait_for_timeout(300)
    ok('Ausschalten: Uhr wieder da', await pg.locator('#tleft').count()==1)
    ok('keine JS-Fehler', not errs, errs[:3])
    await b.close()
  print('\n'.join(res))
asyncio.run(main())
