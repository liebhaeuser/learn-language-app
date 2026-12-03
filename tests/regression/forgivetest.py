import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rt import *
import asyncio
exec(open(os.path.join(HERE, "phase2b.py")).read().split('\nasync def main(')[0])

async def put(pg, d):
    await pg.evaluate("""(d) => new Promise(res => { const r = indexedDB.open('vokabeltraining', 1); r.onsuccess = () => { const tx = r.result.transaction('kv', 'readwrite'); tx.objectStore('kv').put(d, 'data'); tx.oncomplete = () => res(1); }; })""", d)

async def prep(b, lrs, level, fg=None, keep=3):
    ctx, pg, errs = await newpage(b, lrs=lrs)
    await pg.goto(BASE); await pg.wait_for_timeout(500)
    d = await data(pg)
    bk = d['books'][1]
    bk['chapters'] = [dict(bk['chapters'][0], items=[i for i in bk['chapters'][0]['items'] if i['kind'] == 'word'][:keep])]
    for c in bk['chapters']:
        for i in c['items']:
            i['level'] = level; i['due'] = '2000-01-01'; i.pop('up', None); i.pop('day', None); i.pop('hits', None); i.pop('miss', None)
            if fg: i['fg'] = fg
            else: i.pop('fg', None)
    await put(pg, d)
    await pg.reload(); await pg.wait_for_timeout(600)
    return ctx, pg, errs

async def items(pg):
    d = await data(pg)
    return [i for c in d['books'][1]['chapters'] for i in c['items']]

async def m():
    async with async_playwright() as p:
        b = await p.chromium.launch(**LAUNCH)
        # F1: first mistake at level 3 is forgiven
        ctx, pg, errs = await prep(b, False, 3)
        await setup(pg, mode='Eintippen')
        await solve(pg, correct=False); await pg.wait_for_timeout(300)
        w = [i for i in await items(pg) if i.get('miss')]
        t = await pg.evaluate("new Date().toLocaleDateString('sv')")
        ok('F1 erster Fehler ab Stufe 3: Stufe bleibt', len(w) == 1 and w[0]['level'] == 3, [(i['term'], i['level']) for i in w])
        ok('F2 Fehler gemerkt (fg), Fälligkeit morgen', len(w) == 1 and w[0].get('fg') == t and w[0]['due'] > t, w[:1])
        ok('F3 Fehlerzähler (miss) zählt trotzdem', len(w) == 1 and w[0]['miss'] == 1)
        # F4: override restores fg
        if await pg.locator('#override, button:has-text("war richtig")').count():
            pass
        await ctx.close()
        # F5: second mistake within a week costs a level
        t0 = None
        ctx, pg, errs = await prep(b, False, 3)
        t = await pg.evaluate("new Date().toLocaleDateString('sv')")
        await ctx.close()
        ctx, pg, errs = await prep(b, False, 3, fg=t)
        await setup(pg, mode='Eintippen')
        await solve(pg, correct=False); await pg.wait_for_timeout(300)
        w = [i for i in await items(pg) if i.get('miss')]
        ok('F5 zweiter Fehler in 7 Tagen: eine Stufe weniger', len(w) == 1 and w[0]['level'] == 2, [(i['term'], i['level']) for i in w])
        await ctx.close()
        # F6: fg older than 7 days is forgotten
        ctx, pg, errs = await prep(b, False, 3, fg='2000-01-01')
        await setup(pg, mode='Eintippen')
        await solve(pg, correct=False); await pg.wait_for_timeout(300)
        w = [i for i in await items(pg) if i.get('miss')]
        ok('F6 alter Fehler (über 7 Tage) zählt nicht mehr', len(w) == 1 and w[0]['level'] == 3, [(i['term'], i['level']) for i in w])
        await ctx.close()
        # F7: level 1 has no forgiveness
        ctx, pg, errs = await prep(b, False, 1)
        await setup(pg, mode='Eintippen')
        await solve(pg, correct=False); await pg.wait_for_timeout(300)
        w = [i for i in await items(pg) if i.get('miss')]
        ok('F7 Stufe 1: Fehler kostet wie bisher', len(w) == 1 and w[0]['level'] == 0, [(i['term'], i['level']) for i in w])
        await ctx.close()
        # A: LRS auto tiles after two wrong typed answers
        ctx, pg, errs = await prep(b, True, 2)
        await setup(pg, mode='Eintippen')
        wrongs = {}; bad = []; tiles_after = 0
        for n in range(30):
            if not await pg.locator('#q').count(): break
            ask = (await pg.inner_text('.ask')).strip().split('\n')[0].strip()
            typing = await pg.locator('#ti').count() > 0
            key = min(ask, DIC.get(ask, ask))
            if typing:
                if wrongs.get(key, 0) >= 2: bad.append(ask)
                wrongs[key] = wrongs.get(key, 0) + 1
                await pg.fill('#ti', 'zzzz'); await pg.press('#ti', 'Enter')
            else:
                if wrongs.get(key, 0) >= 2: tiles_after += 1
                break_ = await pg.locator('#easier').count()  # tiles question: solve it correctly
                ans = DIC.get(ask)
                if await pg.locator('#pool .tok.l').count():
                    for ch in ans:
                        await pg.locator('#pool .tok.l:not(.used)', has_text=re.compile('^' + re.escape(ch) + '$')).first.click()
                    await pg.click('#bc')
                else:
                    await solve(pg)
            await pg.wait_for_timeout(250)
            if await pg.locator('#nx').count(): await pg.click('#nx'); await pg.wait_for_timeout(200)
        ok('A1 nach 2 falschen Tippantworten kommt kein Tippen mehr für dasselbe Wort', not bad, bad)
        ok('A2 stattdessen Kacheln (mind. einmal gesehen)', tiles_after >= 1, (tiles_after, wrongs))
        ok('Z keine JS-Fehler', not errs, errs[:2])
        await ctx.close()
        print('\n'.join(res)); print(sum(r.startswith('FAIL') for r in res), 'FAIL of', len(res))
asyncio.run(m())
