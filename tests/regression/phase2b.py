import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rt import *
import asyncio, re, json
from playwright.async_api import async_playwright
exec(open(os.path.join(HERE, "phase2.py")).read().split('async def main')[0])

async def newpage(b, lrs):
    ctx = await b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    await ctx.add_init_script(CLOCK)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    async def dlg(d):
        m = re.search(r'(\d+) × (\d+)', d.message)
        if d.type == 'prompt' and m: await d.accept(str(int(m.group(1)) * int(m.group(2))))
        else: await d.dismiss()
    pg.on('dialog', lambda d: asyncio.ensure_future(dlg(d)))
    await pg.route('**/*', lambda r: r.abort() if not r.request.url.startswith('http://127.0.0.1') else r.continue_())
    await pg.goto(BASE); await pg.wait_for_timeout(700)
    await pg.click('.wbook:has-text("Best Shots")')
    await pg.click('.welcome button:has-text("Ja, manchmal")' if lrs else '.welcome button:has-text("Nein")'); await pg.wait_for_timeout(300)
    return ctx, pg, errs

async def setup(pg, mode=None, mins=None, dirn=None):
    await pg.goto(BASE + '#setup'); await pg.wait_for_timeout(300)
    if mode: await pg.click(f'.chip.mode:has-text("{mode}")')
    if mins: await pg.click(f'.chip:has-text("{mins}")')
    if dirn: await pg.click(f'.chip:has-text("{dirn}")')
    await pg.click('button:has-text("Los geht")'); await pg.wait_for_timeout(300)

async def quit_run(pg):
    await pg.click('.runtop button:has-text("Beenden")'); await pg.wait_for_timeout(150)
    if await pg.locator('.modal').count(): await pg.click('.modal button:has-text("Beenden")')
    await pg.wait_for_timeout(300)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**LAUNCH)
        # ============ normal mode ============
        ctx, pg, errs = await newpage(b, lrs=False)
        t = await pg.inner_text('#today')
        ok('D1 Tagesziel mit Balken (ohne LRS)', await pg.locator('#today .bar').count() == 1 and 'Tagesziel: 0 von 10 Wörtern' in t, t.replace('\n', ' | '))
        await pg.goto(BASE + '#settings'); await pg.wait_for_timeout(300)
        await pg.click('.chip:has-text("5 Wörter")'); await pg.wait_for_timeout(300)
        await pg.goto(BASE + '#home'); await pg.wait_for_timeout(300)
        ok('D2 Ziel auf 5 gestellt', 'von 5 Wörtern' in await pg.inner_text('#today'))
        await pg.click('#todaybtn'); await pg.wait_for_timeout(300)
        seen_toast = False
        for k in range(5):
            await solve(pg); await pg.wait_for_timeout(200)
            if await pg.locator('.toast').count() and 'Tagesziel' in await pg.locator('.toast').inner_text(): seen_toast = True
            if await pg.locator('#nx').count(): await pg.click('#nx'); await pg.wait_for_timeout(150)
        await pg.wait_for_timeout(700)
        d = await data(pg)
        ok('D3 Ziel erreicht → Serie 1 gespeichert', d.get('streak', {}).get('n') == 1, d.get('streak'))
        ok('D4 Hinweis "Tagesziel geschafft" gezeigt', seen_toast)
        await pg.goto(BASE + '#home'); await pg.wait_for_timeout(300)
        ok('D5 Home: Tagesziel geschafft, Serie 1 wird nicht angezeigt', 'Tagesziel geschafft!' in await pg.inner_text('#today') and await pg.locator('#today .badge').count() == 0)
        ok('D5b Wochenziel: 1 von 4 Tagen', 'Diese Woche: 1 von 4 Tagen' in await pg.inner_text('#today'), (await pg.inner_text('#today')).replace('\n', ' | '))
        await day(pg, 1)
        await pg.click('#todaybtn'); await pg.wait_for_timeout(300)
        for k in range(5): await solve(pg); await pg.wait_for_timeout(200); await pg.locator('#nx').click() if await pg.locator('#nx').count() else None; await pg.wait_for_timeout(150)
        await quit_run(pg); await pg.wait_for_timeout(500)
        d = await data(pg)
        ok('D6 zweiter Tag in Folge → Serie 2', d.get('streak', {}).get('n') == 2, d.get('streak'))
        await pg.goto(BASE + '#home'); await pg.wait_for_timeout(300)
        print('BODY', (await pg.inner_text('body'))[:300].replace('\n',' | '))
        ok('D7 Serie "2 Tage in Folge" sichtbar', '2 Tage in Folge' in await pg.inner_text('#today'))
        await day(pg, 4)
        ok('D8 nach Pause kein Strafhinweis, Serie ausgeblendet', await pg.locator('#today .badge').count() == 0)

        # pause
        await setup(pg, mode='Multiple Choice', mins='5 Min.')
        t1 = await pg.inner_text('#tleft'); await pg.click('#pause'); await pg.wait_for_timeout(300)
        ok('E1 Pause: Karte sichtbar, Frage verborgen', await pg.locator('#pausecard').count() == 1 and await pg.locator('#q').count() == 0)
        a = await pg.inner_text('#tleft'); await pg.wait_for_timeout(2200); c = await pg.inner_text('#tleft')
        ok('E2 Uhr steht während der Pause', a == c, (a, c))
        await pg.click('#pausecard button'); await pg.wait_for_timeout(300)
        ok('E3 Weiter: Frage wieder da, Uhr läuft', await pg.locator('#q').count() == 1)
        await pg.wait_for_timeout(2200); e = await pg.inner_text('#tleft')
        ok('E4 Uhr läuft nach Pause weiter', e != c, (c, e))
        # reload while paused keeps pause
        await pg.click('#pause'); await pg.wait_for_timeout(300); await pg.reload(); await pg.wait_for_timeout(700)
        ok('E5 Neuladen in der Pause: Pause bleibt', await pg.locator('#pausecard').count() == 1)
        await pg.click('#pausecard button'); await pg.wait_for_timeout(200)
        await quit_run(pg)

        # 20 questions
        await setup(pg, mode='Multiple Choice', mins='20 Fragen')
        ok('F1 20 Fragen: Zähler "1 von 20", keine Pause', '1 von 20' in await pg.inner_text('#tleft') and await pg.locator('#pause').count() == 0, await pg.inner_text('#tleft'))
        n = await run_all(pg, maxn=25)
        ok('F2 nach 20 Antworten Ergebnis', n == 20 and await pg.locator('.stats').count() == 1, n)
        ok('F3 Bonus für 20 richtige (ohne Uhr)', 'Bonuspunkte' in await pg.inner_text('section.card'))
        ok('F4 Ergebnis ohne "Zeit um"', 'Zeit um' not in await pg.inner_text('h2') and 'Geschafft' in await pg.inner_text('h2'), await pg.inner_text('h2'))
        await ctx.close()

        # ============ LRS: reading help ============
        ctx, pg, errs = await newpage(b, lrs=True)
        await setup(pg, mode='Multiple Choice', mins='5 Min.')
        ok('G0 LRS ruhig: keine Punkte-Zeile, kein Prozent', await pg.locator('.meta').count()==0)
        ok('G1 Aufgabe-vorlesen-Knopf bei der Aufgabe', await pg.locator('#q .mode button[aria-label="Aufgabe vorlesen"]').count() == 1)
        ok('G2 Tipp zum langen Drücken', 'Lange auf eine Antwort' in await pg.inner_text('#q'))
        for _ in range(12):
            if await pg.locator('.opt').count(): break
            await solve(pg); await pg.wait_for_timeout(150)
            if await pg.locator('#nx').count(): await pg.click('#nx'); await pg.wait_for_timeout(150)
        box = await pg.locator('.opt').first.bounding_box()
        await pg.mouse.move(box['x'] + 30, box['y'] + 20); await pg.mouse.down(); await pg.wait_for_timeout(800); await pg.mouse.up(); await pg.wait_for_timeout(200)
        ok('G3 langes Drücken wählt NICHT aus', await pg.locator('.opt.right, .opt.wrong').count() == 0 and await pg.locator('#nx').count() == 0)
        await pg.locator('.opt').first.click(); await pg.wait_for_timeout(200)
        ok('G4 normales Tippen wählt aus', await pg.locator('#nx').count() == 1)
        await quit_run(pg)
        # build tokens long-press
        # lenient + marked difference
        await parent_unlock(pg, BASE)
        await pg.locator('#lrs label:has-text("Bedeutung zählt")').click(); await pg.wait_for_timeout(300)
        await setup(pg, mode='Eintippen', mins='5 Min.')
        # need a single word without alternatives: sentences get no spelling card (J1), and typing
        # all alternatives ("a, b") with a slip gets no mark (known markDiff limit)
        for _ in range(20):
            ask = (await pg.inner_text('.ask')).strip().split('\n')[0].strip(); ans = DIC[ask]
            if not re.search(r'[,;/]', ans) and await pg.locator('input#ti').count(): break
            await pg.fill('#ti', ans); await pg.press('#ti', 'Enter'); await pg.wait_for_timeout(200)
            await pg.click('#nx'); await pg.wait_for_timeout(200)
        slip = ans[:-3] + ans[-2:]   # one letter missing near the end
        slip = ans[:-2] + ans[-1]
        await pg.fill('#ti', slip); await pg.press('#ti', 'Enter'); await pg.wait_for_timeout(300)
        fb = await pg.inner_text('#fb')
        marks = await pg.locator('#fb mark.diff').all_inner_texts()
        ok('H1 Rechtschreibfehler: "So schreibt man es" + markierte Stelle', 'So schreibt man es' in fb and len(marks) >= 1, (ask, ans, slip, marks))
        await quit_run(pg)
        # accents / spell practice
        await pg.goto(BASE + '#home'); await pg.wait_for_timeout(500)
        ok('J1 nach Rechtschreib-Ausrutscher: Karte "Schreibweise üben"', await pg.locator('#spellcard').count() == 1)
        pts0 = int(await pg.inner_text('#ptsN'))
        d0 = await data(pg)
        lv0 = {i['id']: i['level'] for c in d0['books'][1]['chapters'] for i in c['items']}
        await pg.click('#spellcard button'); await pg.wait_for_timeout(400)
        ok('J2 Wort groß zu sehen, Abdecken-Knopf, noch kein Eingabefeld', await pg.locator('.look #cover').count() == 1 and await pg.locator('#ti').count() == 0)
        word = (await pg.inner_text('.look .ask')).strip().split('\n')[0].strip()
        await pg.click('#cover'); await pg.wait_for_timeout(300)
        ok('J3 nach Abdecken: Wort verborgen, Eingabefeld da', await pg.locator('.look').count() == 0 and await pg.locator('#ti').count() == 1 and word not in await pg.inner_text('#q .ask'))
        await pg.fill('#ti', word[:-1]); await pg.press('#ti', 'Enter'); await pg.wait_for_timeout(300)
        ok('J4 falsch geschrieben: Fehlerstelle markiert', await pg.locator('#fb mark.diff').count() >= 1 and await pg.locator('#fb .fb.no').count() == 1)
        await pg.click('#nx'); await pg.wait_for_timeout(300)
        # same word comes again (wrong ones are repeated)
        ok('J5 falsches Wort kommt nochmal', await pg.locator('.look').count() == 1 and word in await pg.inner_text('.look .ask'))
        await pg.click('#cover'); await pg.wait_for_timeout(200)
        await pg.fill('#ti', word); await pg.press('#ti', 'Enter'); await pg.wait_for_timeout(300)
        ok('J6 richtig geschrieben', await pg.locator('#fb .fb.ok').count() == 1)
        await pg.click('#nx'); await pg.wait_for_timeout(400)
        ok('J7 Ergebnis "Schreibweise geübt!" (1 Wort)', 'Schreibweise geübt' in await pg.inner_text('h2'), await pg.inner_text('h2'))
        pts1 = int(await pg.inner_text('#ptsN'))
        await pg.wait_for_timeout(500)
        d1 = await data(pg)
        lv1 = {i['id']: i['level'] for c in d1['books'][1]['chapters'] for i in c['items']}
        ok('J8 Schreibweise üben: keine Punkte, Stufe unverändert', pts1 == pts0 and lv1 == lv0, (pts0, pts1))
        # French accent bar reduced
        await pg.goto(BASE + '#home'); await pg.wait_for_timeout(300)
        await pg.click('.books .seg:has-text("Découvertes")'); await pg.wait_for_timeout(300)
        await setup(pg, mode='Eintippen', mins='5 Min.', dirn='Deutsch → Französisch')
        nacc = await pg.locator('.acc button').count()
        ok('K1 Akzentleiste im LRS-Modus: é è à ç + "mehr"', nacc == 5 and await pg.locator('.acc .more').count() == 1, nacc)
        await pg.click('.acc .more'); await pg.wait_for_timeout(200)
        ok('K2 "mehr" zeigt alle Akzente', await pg.locator('.acc button').count() == 11, await pg.locator('.acc button').count())
        await quit_run(pg)
        ok('Z keine JS-Fehler', not errs, errs[:2])
        await ctx.close(); await b.close()
    print('\n'.join(res)); print(sum(r.startswith('FAIL') for r in res), 'FAIL of', len(res))

async def safe():
    try: await main()
    except Exception as e:
        print('\n'.join(res)); print('EXC', str(e)[:300])
asyncio.run(safe())
