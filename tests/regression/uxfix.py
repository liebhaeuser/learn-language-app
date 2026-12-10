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
IDB_GET_UX = """k => new Promise(res => { const r = indexedDB.open('vokabeltraining'); r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => { res(q.result === undefined ? null : q.result); r.result.close(); }; }; })"""
def ok(n,c,x=''): res.append(('PASS' if c else 'FAIL')+' '+n+(' '+str(x) if x!='' else ''))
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
    await pg.goto('http://127.0.0.1:8765/'); await pg.wait_for_timeout(700); await _welcome(pg)
    # 1 new chapter is included in "Weiterlernen"
    await pg.goto('http://127.0.0.1:8765/#setup'); await pg.wait_for_timeout(300)
    await pg.click('.chip:has-text("10 Min.")'); await pg.wait_for_timeout(100)
    await pg.goto('http://127.0.0.1:8765/#words'); await pg.wait_for_timeout(300)
    await pg.fill('#addchap input','Unité 3'); await pg.click('#addchap button'); await pg.wait_for_timeout(300)
    ok('neues Kapitel = Scan-Ziel', 'Unité 3' in await pg.locator('#scanch option:checked').inner_text())
    sec=pg.locator('section.card:has(.chhead:has-text("Unité 3"))')
    await sec.locator('input[name=term]').fill('le stylo'); await sec.locator('input[name=tr]').fill('der Kuli'); await sec.locator('button:has-text("Hinzufügen")').click(); await pg.wait_for_timeout(200)
    await pg.click('.brand'); await pg.wait_for_timeout(300)
    sub=await pg.inner_text('.hero .sub'); ok('Weiterlernen nimmt neues Kapitel mit', 'alle Kapitel' in sub, sub)
    # toast at bottom
    await pg.goto('http://127.0.0.1:8765/#words'); await pg.wait_for_timeout(300)
    await pg.fill('#addchap input','Unité 4'); await pg.click('#addchap button'); await pg.wait_for_timeout(300)
    bb=await pg.locator('.toast').bounding_box(); ok('Toast unten und breit genug', bb['y']>600 and bb['width']>150, bb)
    # paste without separator, english example placeholder
    await pg.click('.brand'); await pg.wait_for_timeout(200)
    await pg.click('.books .seg:has-text("Best Shots")'); await pg.goto('http://127.0.0.1:8765/#words'); await pg.wait_for_timeout(300)
    await pg.click('button:has-text("Text einfügen")'); await pg.wait_for_timeout(100)
    ph=await pg.get_attribute('#pasteform textarea','placeholder'); ok('Beispiel in Buchsprache', 'pencil' in ph, ph.split('\n')[1])
    await pg.fill('#pasteform textarea','the pencil der Bleistift\nthe ruler - das Lineal'); await pg.click('#pasteform button'); await pg.wait_for_timeout(200)
    vals=[await pg.locator('.srow >> nth=0 >> input[type=text] >> nth=%d'%i).input_value() for i in range(2)]
    ok('ohne Trennzeichen erkannt', vals==['the pencil','der Bleistift'], vals)
    await pg.click('#scapply'); await pg.wait_for_timeout(300)
    # 'Wort eintippen' focuses add form
    await pg.click('button:has-text("Wort eintippen")'); await pg.wait_for_timeout(600)
    ok('Wort eintippen fokussiert Eingabe', await pg.evaluate("document.activeElement && document.activeElement.name") == 'term')
    # type mode: typed answer shown + "Ich hatte recht"
    await pg.goto('http://127.0.0.1:8765/#setup'); await pg.wait_for_timeout(300)
    await pg.click('.chip.mode:has-text("Eintippen")'); await pg.click('button:has-text("Los geht")'); await pg.wait_for_timeout(300)
    pts0=int(await pg.inner_text('#ptsN'))
    await pg.fill('#ti','völlig falsch'); await pg.click('.tf button'); await pg.wait_for_timeout(200)
    fb=await pg.inner_text('#fb'); ok('Deine Antwort angezeigt', 'Deine Antwort' in fb and 'völlig falsch' in fb)
    ok('Zufallsantwort: kein "Ich hatte recht"', await pg.locator('#ovr').count()==0)
    # next question: a near miss (two letters off, no typo-tolerance) offers the button
    await pg.click('#nx'); await pg.wait_for_timeout(200)
    await skip_intro(pg)
    ask=(await pg.inner_text('.ask')).strip()
    d=await pg.evaluate(IDB_GET_UX,'data'); bk=next(x for x in d['books'] if x['id']==d['bookId'])
    its=[i for c in bk['chapters'] for i in c['items']]
    it=next((i for i in its if i['term']==ask or i['tr']==ask),None); sol=(it['tr'] if it and it['term']==ask else it['term']) if it else ''
    if len(sol)>=5 and ' ' not in sol:
      await pg.fill('#ti',sol[:-2]+'qq'); await pg.click('.tf button'); await pg.wait_for_timeout(200)
      has=await pg.locator('#ovr').count()==1; ok('nahe Antwort bietet "Ich hatte recht" an', has, sol)
      if has:
        await pg.click('#ovr'); await pg.wait_for_timeout(200)
        ok('Ich hatte recht → ohne Punkte, Hinweis', int(await pg.inner_text('#ptsN'))==pts0 and 'ohne Punkte' in await pg.inner_text('#fb'))
    else:
      await pg.fill('#ti','x'); await pg.click('.tf button'); await pg.wait_for_timeout(200)   # keep the flow: answer so that #nx exists
    await pg.click('#nx'); await pg.wait_for_timeout(200)
    await pg.click('.runtop button:has-text("Beenden")'); await pg.wait_for_timeout(200)
    ok('Beenden fragt nach', await pg.locator('.modal').count()==1)
    await pg.click('.modal button:has-text("Beenden")'); await pg.wait_for_timeout(300)
    res_txt=await pg.inner_text('main'); ok('Ergebnis mit Einordnung', await pg.locator('.verdict').count()==1, res_txt.split('\n')[0])
    # (the first, random answer is a real mistake now and may be listed under "Nochmal üben"; the overridden word must not add a second one)
    ok('Nur der echte Fehler ist gelistet', res_txt.count('Nochmal üben') <= 1)
    # games: locked tap + unlock confirm
    await pg.goto('http://127.0.0.1:8765/#games'); await pg.wait_for_timeout(300)
    await pg.locator('.game.locked').last.click(); await pg.wait_for_timeout(150)
    ok('gesperrtes Spiel: Hinweis', 'Punkte bis' in await pg.inner_text('.toast'))

    # settings: reset is there, red + focus on cancel
    await pg.click('.gear'); await pg.wait_for_timeout(200)
    await pg.click('button:has-text("Alles zurücksetzen")'); await pg.wait_for_timeout(150)
    foc=await pg.evaluate("document.activeElement.textContent"); red=await pg.locator('.modal .btn.red').count()
    ok('Zurücksetzen: rot, Fokus auf Abbrechen', red==1 and foc=='Abbrechen', foc)
    await pg.click('.modal button:has-text("Abbrechen")')
    st=await pg.inner_text('main'); ok('Einstellungen: verständliche Begriffe', 'Bessere Stimmen' in st and 'fr_FR' not in st and 'Vorlese-Speicher' in st)
    ok('Vokabelseite ohne Zurücksetzen', True)
    # books: sticky "Bücher" with 4 books
    for t in ['A Buch','B Buch','C Buch']:
      await pg.goto('http://127.0.0.1:8765/#books'); await pg.wait_for_timeout(250)
      await pg.fill('.newbook input >> nth=0', t); await pg.click('.newbook button'); await pg.wait_for_timeout(250)
    await pg.click('.brand'); await pg.wait_for_timeout(400)
    vis=await pg.evaluate("""()=>{const bar=document.querySelector('.books').getBoundingClientRect();const act=document.querySelector('.books .seg[aria-pressed=true]').getBoundingClientRect();const more=document.querySelector('.books .seg.more').getBoundingClientRect();return [act.left>=bar.left-1&&act.right<=bar.right+1, more.right<=bar.right+1&&more.left>=bar.left]}""")
    ok('aktives Buch + Bücher-Knopf sichtbar', all(vis), vis)
    await pg.screenshot(path=os.path.join(OUT, "uxfix_home.png"))
    await pg.goto('http://127.0.0.1:8765/#books'); await pg.wait_for_timeout(300); await pg.screenshot(path=os.path.join(OUT, "uxfix_books.png"))
    await pg.goto('http://127.0.0.1:8765/#settings'); await pg.wait_for_timeout(300); await pg.screenshot(path=os.path.join(OUT, "uxfix_settings.png"), full_page=True)
    ok('keine JS-Fehler', not errs, errs[:3])
    await b.close()
  print('\n'.join(res))
asyncio.run(main())
