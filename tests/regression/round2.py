import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rt import *
import asyncio, re
from playwright.async_api import async_playwright
res=[]
def ok(n,c,x=''): res.append(('PASS' if c else 'FAIL')+' '+n+(' '+str(x) if x!='' else ''))
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(**LAUNCH)
    ctx=await b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    pg=await ctx.new_page(); errs=[]; dialogs=[]
    async def dlg(d):
      dialogs.append(d.message); await d.dismiss()
    pg.on('dialog', lambda d: asyncio.ensure_future(dlg(d)))
    pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.route('**/*',lambda r:r.abort() if not r.request.url.startswith('http://127.0.0.1') else r.continue_())
    await pg.goto('http://127.0.0.1:8765/'); await pg.wait_for_timeout(700)
    ok('Erststart: Buchwahl', await pg.locator('.welcome .wbook').count()==3, await pg.inner_text('.welcome h2'))
    await pg.click('.wbook:has-text("Best Shots")'); await pg.wait_for_timeout(150)
    ok('Erststart: Frage Lesen/Schreiben', 'Lesen oder Schreiben' in await pg.inner_text('.welcome h2'))
    await pg.click('.welcome button:has-text("Ja, manchmal")'); await pg.wait_for_timeout(250)
    ok('danach Englisch-Buch aktiv', 'Best Shots' in await pg.inner_text('.hero h1'))
    ok('Lesehilfen an (Abstände)', await pg.evaluate("document.body.classList.contains('lrs-read')"))
    await pg.reload(); await pg.wait_for_timeout(600)
    ok('Erststart kommt nicht wieder', await pg.locator('.welcome').count()==0)
    # soft quit dialog: continue is primary and focused; Escape closes
    await pg.click('.hero button:has-text("Weiterlernen")'); await pg.wait_for_timeout(300)
    # answer one question to make "Beenden" ask
    await skip_intro(pg)
    if await pg.locator('#q button:has-text("Umdrehen")').count():
      await pg.click('#q button:has-text("Umdrehen")'); await pg.click('#q button:has-text("Gewusst")')
    elif await pg.locator('.opt').count(): await pg.locator('.opt').first.click()
    elif await pg.locator('#ti').count(): await pg.fill('#ti','x'); await pg.press('#ti','Enter')
    elif await pg.locator('#pool .tok').count():
      n=await pg.locator('#pool .tok').count()
      for j in range(n): await pg.locator('#pool .tok:not(.used)').first.click()
      await pg.click('#bc')
    await pg.wait_for_timeout(300)
    await pg.click('.runtop button:has-text("Beenden")'); await pg.wait_for_timeout(150)
    prim=await pg.locator('.modal .btn:not(.ghost)').inner_text(); foc=await pg.evaluate("document.activeElement.textContent")
    ok('Beenden-Dialog: Weiterlernen ist Hauptknopf + Fokus', prim=='Weiterlernen' and foc=='Weiterlernen', (prim,foc))
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(150)
    ok('Escape schließt Dialog', await pg.locator('.modal').count()==0)
    ok('Uhr ausgeblendet (LRS)', await pg.locator('#tleft').count()==0)
    await pg.click('.runtop button:has-text("Beenden")'); await pg.click('.modal button:has-text("Beenden")'); await pg.wait_for_timeout(300)
    # trivial book: no points
    await pg.goto('http://127.0.0.1:8765/#books'); await pg.wait_for_timeout(300)
    await pg.fill('.newbook input >> nth=0','Trick'); await pg.click('.newbook button'); await pg.wait_for_timeout(300)
    sec=pg.locator('section.card:has(.chhead)').first
    for w in ['a','b','cat']:
      await sec.locator('input[name=term]').fill(w); await sec.locator('input[name=tr]').fill(w); await sec.locator('button:has-text("Hinzufügen")').click(); await pg.wait_for_timeout(120)
    await pg.goto('http://127.0.0.1:8765/#setup'); await pg.wait_for_timeout(300)
    await pg.click('.chip.mode:has-text("Eintippen")'); await pg.click('button:has-text("Los geht")'); await pg.wait_for_timeout(300)
    p0=int(await pg.inner_text('#ptsN'))
    for k in range(6):
      ask=(await pg.inner_text('.ask')).strip()
      await pg.fill('#ti',ask); await pg.press('#ti','Enter'); await pg.wait_for_timeout(200)
      if await pg.locator('#nx').count(): await pg.click('#nx'); await pg.wait_for_timeout(150)
    p1=int(await pg.inner_text('#ptsN')); ok('Schummel-Buch (Wort = Übersetzung): 0 Punkte', p1==p0, p1-p0)
    await pg.click('.runtop button:has-text("Beenden")'); await pg.click('.modal button:has-text("Beenden")'); await pg.wait_for_timeout(300)
    # add form: everything in first field
    await pg.goto('http://127.0.0.1:8765/#words'); await pg.wait_for_timeout(300)
    sec=pg.locator('section.card:has(.chhead)').first
    await sec.locator('input[name=term]').fill('the pencil der Bleistift'); await sec.locator('button:has-text("Hinzufügen")').click(); await pg.wait_for_timeout(200)
    t=await sec.inner_text(); ok('Ein-Feld-Eingabe wird aufgeteilt', 'the pencil' in t and 'der Bleistift' in t)
    ok('Lernstand-Punkte je Wort', await sec.locator('.lv').count()>0)
    # paste title
    await pg.click('button:has-text("Text einfügen")'); await pg.fill('#pasteform textarea','to be keen on sth; She is keen on surfing – every weekend.; etw. gerne machen'); await pg.click('#pasteform button'); await pg.wait_for_timeout(200)
    h=await pg.inner_text('.runtop h2'); vals=[await pg.locator('.srow >> nth=0 >> input[type=text] >> nth=%d'%i).input_value() for i in range(3)]
    ok('Titel "Vokabeln prüfen" + 1 Zeile', h=='Vokabeln prüfen' and '1 Zeile erkannt' in await pg.inner_text('main'), h)
    ok('Strichpunkt vor Gedankenstrich', vals==['to be keen on sth','etw. gerne machen','She is keen on surfing – every weekend.'], vals)
    await pg.click('.runtop button:has-text("Abbrechen")'); await pg.wait_for_timeout(200)
    # text file import: same review list, existing words are not added twice
    fp=os.path.join(OUT,'import.txt'); open(fp,'w',encoding='utf-8').write('the pencil\tder Bleistift\npale\tHis skin was pale.\tblass\nto do practical work\t\tpraktische Arbeit verrichten\n')
    await pg.set_input_files('#txtf', fp); await pg.wait_for_timeout(300)
    ok('Datei-Import: Prüfansicht mit 3 Zeilen', '3 Zeilen erkannt' in await pg.inner_text('main'))
    ok('Datei-Import: vorhandenes Wort markiert', await pg.locator('.srow .why:has-text("schon im Buch")').count()==1)
    ok('Datei-Import: Beispielsatz übernommen', await pg.locator('.srow >> nth=1 >> input.exi').input_value()=='His skin was pale.')
    await pg.click('#scapply'); await pg.wait_for_timeout(300)
    ok('Datei-Import: 2 übernommen, 1 vorhanden', '2 Vokabeln übernommen' in await pg.inner_text('.toast') and '1 schon vorhanden' in await pg.inner_text('.toast'), await pg.inner_text('.toast'))
    # parents area: 10 taps on the version number
    await pg.goto('http://127.0.0.1:8765/#games'); await pg.wait_for_timeout(300)
    ok('Spiele-Freischaltung ohne Elternbereich versteckt', await pg.locator('button:has-text("alle Spiele freischalten")').count()==0)
    await pg.goto('http://127.0.0.1:8765/#settings'); await pg.wait_for_timeout(300)
    for _ in range(9): await pg.click('#ver')
    ok('9x tippen reicht nicht', await pg.locator('#parents').count()==0)
    await pg.click('#ver'); await pg.wait_for_timeout(200)
    ok('10x tippen: Elternbereich offen', await pg.locator('#parents').count()==1)
    await pg.goto('http://127.0.0.1:8765/#games'); await pg.wait_for_timeout(300)
    ok('danach Spiele-Freischaltung sichtbar', await pg.locator('button:has-text("alle Spiele freischalten")').count()==1)
    n0=len(dialogs); await pg.click('button:has-text("alle Spiele freischalten")'); await pg.wait_for_timeout(300)
    ok('ohne Rechenaufgabe freigeschaltet', len(dialogs)==n0 and await pg.locator('.game.locked').count()==0, dialogs[-1:])
    await pg.reload(); await pg.wait_for_timeout(600); await pg.goto('http://127.0.0.1:8765/#settings'); await pg.wait_for_timeout(300)
    ok('nach Neuladen wieder gesperrt', await pg.locator('#parents').count()==0)
    # game error has retry (stub build)
    await pg.goto('http://127.0.0.1:8765/#settings'); await pg.wait_for_timeout(200)
    ok('keine JS-Fehler', not errs, errs[:3])
    await b.close()
# results also when the script stops early (an exception would hide all PASS/FAIL lines)
try: asyncio.run(main())
finally: print('\n'.join(res))
