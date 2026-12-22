import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rt import *
import asyncio
exec(open(os.path.join(HERE, "phase2b.py")).read().split('\nasync def main(')[0])
# Letter grid: trace the solution (tap and drag), wrong trace shows the path, switch back to tiles.
IDB_GET = """k => new Promise(res => { const r = indexedDB.open('vokabeltraining'); r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => { res(q.result === undefined ? null : q.result); r.result.close(); }; }; })"""
def path_for(word, cells, n):
    w = word.lower()
    def near(a, b): return abs(a//n - b//n) + abs(a % n - b % n) == 1
    def go(path):
        if len(path) == len(w): return path
        for k in range(n*n):
            if k not in path and cells[k] == w[len(path)] and (not path or near(path[-1], k)):
                r = go(path + [k])
                if r: return r
        return None
    return go([])
async def solution(pg):
    ask = (await pg.inner_text('.ask')).strip()
    d = await pg.evaluate(IDB_GET, 'data'); bk = next(x for x in d['books'] if x['id'] == d['bookId'])
    for c in bk['chapters']:
        for i in c['items']:
            if i['term'] == ask: return i['tr']
            if i['tr'] == ask: return i['term']
    return ''
async def to_grid(pg):
    if await pg.locator('.runtop').count():   # leave the running round first (the nav guard asks)
        await pg.click('.runtop button:has-text("Beenden")'); await pg.wait_for_timeout(200)
        if await pg.locator('.modal button:has-text("Beenden")').count(): await pg.click('.modal button:has-text("Beenden")')
        await pg.wait_for_timeout(300)
    await pg.goto('http://127.0.0.1:8765/#setup'); await pg.wait_for_timeout(300)
    await pg.click('.chip.mode:has-text("Eintippen")'); await pg.click('button:has-text("Los geht")'); await pg.wait_for_timeout(300)
    for _ in range(40):
        await skip_intro(pg)
        if await pg.locator('#gridgo').count(): break
        await pg.fill('#ti', 'x'); await pg.click('.tf button'); await pg.wait_for_timeout(120); await pg.click('#nx'); await pg.wait_for_timeout(150)
    sol = await solution(pg)
    await pg.click('#gridgo'); await pg.wait_for_timeout(200)
    cells = [((await pg.locator('.gc').nth(k).text_content()) or '').lower() for k in range(await pg.locator('.gc').count())]
    n = int(len(cells) ** .5 + .5)
    return sol, cells, n
async def m0():
    async with async_playwright() as p:
        b = await p.chromium.launch(**LAUNCH)
        ctx, pg, errs = await newpage(b, lrs=False)
        await pg.wait_for_timeout(500)
        sol, cells, n = await to_grid(pg)
        ok('G1 Gitter erscheint mit n*n Feldern', n >= 4 and n * n == len(cells) and await pg.locator('#lgrid').count() == 1, (n, len(cells)))
        path = path_for(sol, cells, n)
        ok('G2 Lösung ist im Gitter nachzufahren', path is not None, sol)
        p0 = int(await pg.inner_text('#ptsN'))
        # tap one cell after the other
        for k in path: await pg.locator('.gc').nth(k).click(); await pg.wait_for_timeout(40)
        ok('G3 angetippte Buchstaben stehen oben', (((await pg.text_content('#built')) or '').strip().lower()) == sol.lower(), await pg.text_content('#built'))
        await pg.click('#bc'); await pg.wait_for_timeout(250)
        ok('G4 richtig nachgefahren zählt', 'ok' in (await pg.get_attribute('#fb .fb', 'class')), await pg.get_attribute('#fb .fb', 'class'))
        ok('G5 Punkte nur wie bei Kacheln (12)', int(await pg.inner_text('#ptsN')) - p0 <= 12, int(await pg.inner_text('#ptsN')) - p0)
        # drag with the mouse, second question
        await pg.click('#nx'); await pg.wait_for_timeout(200)
        sol, cells, n = await to_grid(pg)
        path = path_for(sol, cells, n)
        boxes = [await pg.locator('.gc').nth(k).bounding_box() for k in path]
        await pg.evaluate('window.__sy0 = window.scrollY')
        c = lambda bx: (bx['x'] + bx['width'] / 2, bx['y'] + bx['height'] / 2)
        x, y = c(boxes[0]); await pg.mouse.move(x, y); await pg.mouse.down()
        for bx in boxes[1:]:
            x, y = c(bx); await pg.mouse.move(x, y, steps=4)
        await pg.mouse.up(); await pg.wait_for_timeout(100)
        ok('G6b Gitter bleibt beim Wischen an seinem Platz', abs((await pg.locator('.gc').nth(path[0]).bounding_box())['y'] - boxes[0]['y'] - (await pg.evaluate('window.__sy0 - window.scrollY'))) < 2)
        ok('G6 Wischen durch die Felder', (((await pg.text_content('#built')) or '').strip().lower()) == sol.lower(), await pg.text_content('#built'))
        # a cell that is not a neighbour is ignored
        far = next((k for k in range(n * n) if k not in path and abs(k // n - path[-1] // n) + abs(k % n - path[-1] % n) != 1), None)
        before = len(path)
        if far is not None:
            await pg.locator('.gc').nth(far).click(); await pg.wait_for_timeout(60)
            ok('G7 Feld ohne Nachbarschaft wird nicht angehängt', await pg.locator('.gc.on').count() == before, await pg.locator('.gc.on').count())
        # a diagonal neighbour is ignored as well
        diag = next((k for k in range(n * n) if k not in path and abs(k // n - path[-1] // n) == 1 and abs(k % n - path[-1] % n) == 1), None)
        if diag is not None:
            await pg.locator('.gc').nth(diag).click(); await pg.wait_for_timeout(60)
            ok('G7b schräges Feld wird nicht angehängt', await pg.locator('.gc.on').count() == before, await pg.locator('.gc.on').count())
        await pg.click('#gridclr'); await pg.wait_for_timeout(80)
        # keyboard: Enter on the last cell takes it back
        for k in path[:2]: await pg.locator('.gc').nth(k).press('Enter'); await pg.wait_for_timeout(40)
        await pg.locator('.gc').nth(path[1]).press('Enter'); await pg.wait_for_timeout(60)
        ok('G7c Tastatur nimmt das letzte Feld zurück', await pg.locator('.gc.on').count() == 1, await pg.locator('.gc.on').count())
        await pg.click('#gridclr'); await pg.wait_for_timeout(80)
        ok('G8 Neu ansetzen leert den Weg', await pg.locator('.gc.on').count() == 0)
        # wrong trace: one cell off the path, then check -> wrong, hidden path shown
        await pg.locator('.gc').nth(path[1]).click(); await pg.wait_for_timeout(40); await pg.click('#bc'); await pg.wait_for_timeout(250)
        ok('G9 falscher Weg: Fehler und Lösung sichtbar', 'no' in (await pg.get_attribute('#fb .fb', 'class')) and await pg.locator('.gc.sol').count() == len(sol), await pg.locator('.gc.sol').count())
        await pg.click('#nx'); await pg.wait_for_timeout(200)
        # back to tiles
        sol, cells, n = await to_grid(pg)
        await pg.click('#gridtog'); await pg.wait_for_timeout(150)
        ok('G10 zurück zu Kacheln', await pg.locator('#pool .tok').count() >= len(sol) and await pg.locator('#lgrid').count() == 0)
        # reload keeps the question as a grid
        await pg.click('#gridtog'); await pg.wait_for_timeout(150)
        await pg.reload(); await pg.wait_for_timeout(900)
        ok('G11 nach Neuladen weiter im Gitter', await pg.locator('#lgrid').count() == 1)
        ok('Z keine JS-Fehler', not errs, errs[:2])
        await b.close()
    print('\n'.join(res))
async def m():
    try: await m0()
    except Exception as e:
        import traceback
        ok('Abbruch', False, (str(e).replace('\n', ' | ')[:700] + ' @ ' + ' <- '.join(f'{f.name}:{f.lineno}' for f in traceback.extract_tb(e.__traceback__)[::-1][:3])))
        print('\n'.join(res))
asyncio.run(m())
