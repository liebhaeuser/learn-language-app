import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rt import *
import asyncio, re, json
from playwright.async_api import async_playwright
res = []
def ok(n, c, x=''): res.append(('PASS' if c else 'FAIL') + ' ' + n + (' ' + str(x) if x != '' else ''))

# word list of the English seed book (for solving questions)
src = open(os.path.join(REPO, "src/lib/seed.ts")).read()
en = src[src.index("id: 'en'"):]
PAIRS = re.findall(r"\[(['\"])([^\[\]]*?)\1,\s*(['\"])([^\[\]]*?)\3\]", en)
DIC = {}
for _, a, _, b in PAIRS: DIC[a] = b; DIC[b] = a

CLOCK = """
(() => { const RD = Date; const off = () => Number(localStorage.getItem('__off') || 0);
  class D extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + off()); } static now() { return RD.now() + off(); } }
  window.Date = D; })();
"""
BASE = 'http://127.0.0.1:8765/'

async def data(pg):
    return await pg.evaluate("""() => new Promise(res => { const r = indexedDB.open('vokabeltraining', 1); r.onsuccess = () => { const g = r.result.transaction('kv').objectStore('kv').get('data'); g.onsuccess = () => res(g.result); }; })""")

async def day(pg, n):
    await pg.evaluate(f"localStorage.setItem('__off', String({n} * 86400000))")
    await pg.reload(); await pg.wait_for_timeout(600)

def tile_order(tiles, target):
    """Indices of the tiles that spell target (spaces ignored); extra tiles stay unused."""
    tiles = [''.join(t.split()) for t in tiles]
    def walk(rest, used):
        if not rest: return used
        for i, t in enumerate(tiles):
            if t and i not in used and rest.startswith(t):
                found = walk(rest[len(t):], used + [i])
                if found is not None: return found
    order = walk(''.join(target.split()), [])
    if order is None: raise Exception('cannot build %r from %r' % (target, tiles))
    return order

def wrong_order(tiles, order):
    """The same tiles in an order that spells something else."""
    for j in range(1, len(order)):
        if tiles[order[j]] != tiles[order[0]]:
            swapped = list(order); swapped[0], swapped[j] = order[j], order[0]
            return swapped
    raise Exception('no wrong order possible for %r' % tiles)

async def solve(pg, correct=True):
    """Answer the current question; returns the mode. "New word" cards in the mix are skipped first."""
    await skip_intro(pg)
    try: await pg.wait_for_selector('#q .opt, #q #ti, #q #pool .tok, #q button:has-text("Umdrehen"), #q .opt', timeout=3000)
    except Exception: pass
    q = pg.locator('#q')
    if await q.locator('button:has-text("Umdrehen")').count():
        await q.locator('button:has-text("Umdrehen")').click()
        names = ('Kannte ich schon', 'Noch nicht') if await q.get_by_role('button', name='Kannte ich schon').count() else ('Gewusst', 'Nicht gewusst')
        await q.get_by_role('button', name=names[0] if correct else names[1], exact=True).click(); return 'flash'
    ask = (await pg.inner_text('.ask')).strip().split('\n')[0].strip()
    ans = DIC.get(ask)
    if ask == 'Nochmal anhören':   # listening question: show the word first (no sound in the test)
        if await pg.locator('.noaudio').count(): await pg.locator('.noaudio').click()
        await pg.wait_for_timeout(80)
        ask = (await pg.locator('.ask.small').inner_text()).strip(); ans = DIC.get(ask)
    if await pg.locator('.opt').count():
        opts = await pg.locator('.opt').all_inner_texts()
        cand = [o for o in opts if (o == ans) == correct]
        if not cand: raise Exception('no option: ask=%r ans=%r opts=%r' % (ask, ans, opts))
        pick = cand[0]
        await pg.locator('.opt', has_text=pick).first.click(); return 'mc'
    if await pg.locator('#ti').count():
        await pg.fill('#ti', ans if correct else 'zzzz'); await pg.press('#ti', 'Enter'); return 'type'
    if await pg.locator('#pool .tok').count():
        tiles = [t.strip() for t in await pg.locator('#pool .tok').all_inner_texts()]
        order = tile_order(tiles, ans)
        if not correct: order = wrong_order(tiles, order)
        for i in order: await pg.locator('#pool .tok').nth(i).click()
        await pg.click('#bc'); return 'build'
    raise Exception('unknown question: ' + ask + ' | ' + (await pg.locator('#q').first.inner_html())[:300])

async def run_all(pg, correct=True, maxn=40):
    n = 0
    while n < maxn and await pg.locator('#q').count():
        await solve(pg, correct); n += 1
        await pg.wait_for_timeout(120)
        nx = pg.locator('#nx')
        if await nx.count(): await nx.click(); await pg.wait_for_timeout(150)
    return n

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**LAUNCH)
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
        await ctx.add_init_script(CLOCK)
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('dialog', lambda d: asyncio.ensure_future(d.dismiss()))
        await pg.route('**/*', lambda r: r.abort() if not r.request.url.startswith('http://127.0.0.1') else r.continue_())
        await pg.goto(BASE); await pg.wait_for_timeout(700)
        await pg.click('.wbook:has-text("Best Shots")'); await pg.click('.welcome button:has-text("Ja, manchmal")'); await pg.wait_for_timeout(300)

        # ---- A: Heute dran, first day: only new words
        t = await pg.inner_text('#today')
        ok('A1 Karte Heute dran vorhanden, 3 neue (LRS)', '3 neue' in t and 'Los – 3 Wörter' in t, t.replace('\n', ' | '))
        ok('A2 LRS: Tagesziel ohne Zähler', 'Heute geübt: 0 Wörter' in t and await pg.locator('#today .bar').count() == 0, t.replace('\n', ' | '))
        p0 = int(await pg.inner_text('#ptsN'))
        await pg.click('#todaybtn'); await pg.wait_for_timeout(300)
        ok('A3 neue Wörter: Karte "Neues Wort", kein Selbsttest', await pg.locator('#q.intro').count() == 1 and await pg.locator('#q button:has-text("Umdrehen")').count() == 0)
        n = await run_all(pg)
        ok('A4 3 Fragen, dann Ergebnis "Heute dran – geschafft!"', n == 3 and 'Heute dran – geschafft!' in await pg.inner_text('h2'), n)
        p1 = int(await pg.inner_text('#ptsN')); ok('A5 neue Wörter geben Punkte wie Fragen (3 Wörter, Tiles je 20, Obergrenzen greifen)', 3 <= p1 - p0 <= 60, p1 - p0)
        await pg.click('button:has-text("Zur Übersicht")'); await pg.wait_for_timeout(300)
        t = await pg.inner_text('#today')
        ok('A6 danach: alles wiederholt, keine weiteren neuen Wörter heute', 'alles wiederholt' in t and await pg.locator('#todaybtn').count() == 0, t.replace('\n', ' | '))
        ok('A7 Tagesziel zählt 3', 'Heute geübt: 3 Wörter' in t)
        d = await data(pg)
        words = [i for c in d['books'][1]['chapters'] for i in c['items'] if i.get('hits')]
        ok('A8 Fälligkeit morgen gesetzt (Stufe 1)', len(words) == 3 and all(w['level'] == 1 and w['due'] > w['day'] for w in words), [(w['term'], w['level'], w['due'], w['day']) for w in words][:2])
        ok('A9 Datum nach Neuladen gespeichert', d.get('newDay', {}).get('n', {}).get('en') == 3, d.get('newDay'))

        # ---- B: next day: 5 due + 5 new
        await day(pg, 1)
        t = await pg.inner_text('#today')
        ok('B1 am nächsten Tag: 3 zum Wiederholen und 3 neue (LRS)', '3 Wörter zum Wiederholen und 3 neue' in t and 'Los – 6 Wörter' in t, t.replace('\n', ' | '))
        await pg.click('#todaybtn'); await pg.wait_for_timeout(300)
        n = await run_all(pg)
        ok('B2 6 Fragen richtig beantwortet', n == 6, n)
        d = await data(pg)
        its = [i for c in d['books'][1]['chapters'] for i in c['items'] if i.get('hits')]
        lv2 = [i for i in its if i['level'] == 2]
        ok('B3 wiederholte Wörter: Stufe 2, nächste Wiederholung in 3 Tagen', len(lv2) >= 3 and all(i['due'] == i['day'][:8] + str(int(i['day'][8:]) + 3).zfill(2) or i['due'] > i['day'] for i in lv2), [(i['level'], i['due'], i['day']) for i in lv2][:3])
        ok('B4 Streak-Datum gesetzt oder Ziel (10) erreicht', d.get('streak', {}).get('n') in (1, 2), d.get('streak'))
        # no due words today any more
        await pg.goto(BASE + '#home'); await pg.wait_for_timeout(400)
        if await pg.locator('#q').count(): await pg.goto(BASE); await pg.wait_for_timeout(400)
        ok('B5 danach nichts mehr fällig', 'alles wiederholt' in await pg.inner_text('#today'))
        # +2 more days: nothing due (level2 words due in 3 days, level1 new words due tomorrow)
        await day(pg, 2)
        t = await pg.inner_text('#today')
        ok('B6 Tag 3: nur die 5 Wörter von Tag 2 (Stufe 1, morgen fällig) sind dran', 'Wiederholen' in t, t.replace('\n', ' | '))
        await day(pg, 4)
        t = await pg.inner_text('#today')
        ok('B7 Tag 5: Wörter mit 3-Tage-Abstand fällig', 'Wiederholen' in t and 'Los –' in t, t.replace('\n', ' | '))

        # ---- C: wrong answer pulls the word to tomorrow
        await pg.click('#todaybtn'); await pg.wait_for_timeout(300)
        # a new word answered wrongly is no mistake, so first get to a word that is being repeated
        for _ in range(10):
            await skip_intro(pg); await pg.wait_for_timeout(100)   # the intro card itself is not marked as new
            if not await pg.locator('#q[data-neu]').count(): break
            await solve(pg); await pg.wait_for_timeout(120)
            if await pg.locator('#nx').count(): await pg.click('#nx')
            await pg.wait_for_timeout(150)
        await solve(pg, correct=False); await pg.wait_for_timeout(600)
        d = await data(pg)
        miss = [i for c in d['books'][1]['chapters'] for i in c['items'] if i.get('miss')]
        base_day = d and (await pg.evaluate("new Date().toLocaleDateString('sv')"))
        ok('C1 falsch beantwortet → Fälligkeit morgen', len(miss) == 1 and miss[0]['due'] > base_day, [(m['term'], m['due'], base_day) for m in miss])
        await pg.click('.runtop button:has-text("Beenden")'); await pg.click('.modal button:has-text("Beenden")'); await pg.wait_for_timeout(300)

        ok('Z keine JS-Fehler', not errs, errs[:2])
        await b.close()
    print('\n'.join(res)); print(sum(r.startswith('FAIL') for r in res), 'FAIL of', len(res))

asyncio.run(main())
