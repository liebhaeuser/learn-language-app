import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rt import *
import asyncio, json
exec(open(os.path.join(HERE, "phase2b.py")).read().split('\nasync def main(')[0])
# Mix: a never-practised word is first shown as a "new word" card (focus on "Weiter", no points, no level change),
# then asked with multiple choice; self-rated cards never appear in the mix.

async def item_by_term(pg, term):
    await pg.wait_for_timeout(400)   # the store saves debounced
    d = await data(pg)
    for b in d['books']:
        for c in b['chapters']:
            for i in c['items']:
                if i['term'] == term: return i
    return None

async def play_on(pg, intros):
    """Answer the rest of the round; counts intro cards per word and self-rated cards (in intros['__cards'])."""
    cards = 0
    for _ in range(25):
        if await pg.locator('#nx').count():
            try: await pg.click('#nx', timeout=2000)
            except Exception: pass   # the app may have moved on by itself
            await pg.wait_for_timeout(150)
        if not await pg.locator('#q').count(): break
        if await pg.locator('#q.intro').count():
            t = (await pg.inner_text('#q .ask')).strip().split('\n')[0].strip(); intros[t] = intros.get(t, 0) + 1
            await pg.click('#introNext'); await pg.wait_for_timeout(150)
            if not await pg.locator('#q').count(): break
            if not (await pg.locator('.opt').count() >= 2 or await pg.locator('#pool .tok').count() > 0): cards += 100
        if await pg.locator('#q button:has-text("Umdrehen")').count(): cards += 1
        await solve(pg, True); await pg.wait_for_timeout(200)
    intros['__cards'] = cards

async def m():
    async with async_playwright() as p:
        b = await p.chromium.launch(**LAUNCH)
        ctx, pg, errs = await newpage(b, lrs=False)
        await pg.goto(BASE + '#setup'); await pg.wait_for_timeout(300)
        ok('M0 Karteikarten-Untertitel "In Ruhe durchgehen"', 'In Ruhe durchgehen' in await pg.inner_text('.chip.mode:has-text("Karteikarten")'))
        await setup(pg, mode='Mix', mins='20 Fragen')
        # sentences never get an intro card, so start again until the round begins with a word
        for _ in range(8):
            await pg.wait_for_timeout(400)
            if await pg.locator('#q.intro').count(): break
            await quit_run(pg); await setup(pg, mode='Mix', mins='20 Fragen')
        await pg.wait_for_timeout(300)
        ok('M1 erste Karte ist "Neues Wort"', await pg.locator('#q.intro').count() == 1 and 'Neues Wort' in await pg.inner_text('#q .mode'), (await pg.inner_text('body'))[:200].replace('\n', ' | '))
        term = (await pg.inner_text('#q .ask')).strip().split('\n')[0].strip()
        tr = (await pg.inner_text('#q .back span')).strip()
        ok('M2 Wort und Übersetzung sichtbar', DIC.get(term) == tr, (term, tr))
        ok('M3 Fokus auf "Weiter"', await pg.evaluate("document.activeElement && document.activeElement.id") == 'introNext')
        lab = await pg.get_attribute('#introNext', 'aria-label') or ''
        ok('M4 "Weiter" mit aria-label', 'Weiter' in lab and term in lab, lab)
        ok('M5 keine Selbstbewertung', await pg.locator('#q button:has-text("Gewusst"), #q button:has-text("Umdrehen")').count() == 0)
        await pg.wait_for_timeout(2500)
        ok('M6 kein automatisches Weiter', await pg.locator('#q.intro').count() == 1)
        it = await item_by_term(pg, term)
        ok('M7 keine Punkte, Stufe, Fälligkeit', await pg.inner_text('#rpts') == '0' and it and not it.get('level') and not it.get('due') and not it.get('hits'), it)
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
        ok('M8 danach Multiple Choice zum selben Wort', await pg.locator('#q.intro').count() == 0 and await pg.locator('.opt').count() >= 2
           and 'Multiple Choice' in await pg.inner_text('#q .mode') and (await pg.inner_text('#q .ask')).strip().split('\n')[0].strip() in (term, tr))
        ok('M9 "Neues Wort" zählt nicht als Frage', '1 von 20' in await pg.inner_text('#tleft'), await pg.inner_text('#tleft'))
        # play on: never a self-rated card, every word introduced at most once
        intros, cards = {}, 0
        try:
          await solve(pg, True); await pg.wait_for_timeout(200)
          await play_on(pg, intros)
        except Exception as e:
          ok('M10a Runde weiterspielen ohne Fehler', False, (type(e).__name__, str(e)[:160], (await pg.inner_text('main'))[:80].replace(chr(10), ' ')))
        cards = intros.pop('__cards', 0)
        intros[term] = intros.get(term, 0) + 1
        ok('M10 keine Karteikarten im Mix', cards == 0, cards)
        ok('M11 jedes Wort höchstens einmal "Neues Wort"', all(v == 1 for v in intros.values()), intros)
        if await pg.locator('#q').count(): await quit_run(pg); await pg.wait_for_timeout(200)
        if await pg.locator('.modal').count(): await pg.click('.modal button:has-text("Beenden")'); await pg.wait_for_timeout(300)
        # time box runs out while a "new word" card is open: the button leads to the result
        ctx2, pg2, errs2 = await newpage(b, lrs=False)
        await setup(pg2, mode='Mix', mins='2 Min.')
        for _ in range(8):   # sentences never get an intro card: start again until the round begins with a word
            await pg2.wait_for_timeout(400)
            if await pg2.locator('#q.intro').count(): break
            await quit_run(pg2); await setup(pg2, mode='Mix', mins='2 Min.')
        ok('M12 neue Runde beginnt mit "Neues Wort"', await pg2.locator('#q.intro').count() == 1)
        await pg2.evaluate("localStorage.setItem('__off', String(3 * 60000))"); await pg2.wait_for_timeout(800)
        ok('M13 Zeit um: Knopf "Ergebnis"', (await pg2.inner_text('#introNext')).strip() == 'Ergebnis')
        await pg2.click('#introNext'); await pg2.wait_for_timeout(300)
        t2 = await pg2.inner_text('main')
        ok('M14 sanft beendet: Ergebnis ohne Frage', 'Zeit um' in t2 or 'Ergebnis' in t2 or 'Fragen' in t2, t2[:80].replace('\n', ' '))
        # clicking "Einstellungen" during a run: confirm, then the settings open (not the result page)
        await pg2.goto(BASE + '#setup'); await setup(pg2, mode='Mix', mins='5 Min.')
        await pg2.click('.gear'); await pg2.wait_for_timeout(200)
        ok('G1 Zahnrad im Lernen fragt nach', await pg2.locator('.modal').count() == 1)
        await pg2.click('.modal button:has-text("Beenden")'); await pg2.wait_for_timeout(400)
        ok('G2 danach Einstellungen', await pg2.evaluate("document.body.dataset.view") == 'settings', await pg2.evaluate("document.body.dataset.view"))
        ok('keine JS-Fehler', not errs and not errs2, (errs + errs2)[:3])
        await b.close()

try: asyncio.run(m())
finally: print('\n'.join(res))
