import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rt import *
import asyncio, re, json, sys, random
from playwright.async_api import async_playwright

# usage: sim100.py NAME LRS(0/1) WRONG_RATE MODE(today|timebox) OPTIONAL_N BOOK(en|fr) MAXDAYS
NAME, LRS, WRONG, MODE, OPT, BOOKID, MAXDAYS = sys.argv[1], int(sys.argv[2]), float(sys.argv[3]), sys.argv[4], int(sys.argv[5]), sys.argv[6], int(sys.argv[7])
rng = random.Random(hash(NAME) & 0xffff)

src = open(os.path.join(REPO, "src/lib/seed.ts")).read()
DIC = {}
for _, a, _, b in re.findall(r"\[(['\"])([^\[\]]*?)\1,\s*(['\"])([^\[\]]*?)\3\]", src): DIC[a] = b; DIC[b] = a
CLOCK = """
(() => { const RD = Date; const off = () => Number(localStorage.getItem('__off') || 0);
  class D extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + off()); } static now() { return RD.now() + off(); } }
  window.Date = D; })();
"""
BASE = 'http://127.0.0.1:8765/'
LOG = open(os.path.join(OUT, f'sim_{NAME}.log'), 'w')
def log(*a):
    s = ' '.join(str(x) for x in a); LOG.write(s + '\n'); LOG.flush()

async def data(pg):
    return await pg.evaluate("""() => new Promise(res => { const r = indexedDB.open('vokabeltraining', 1); r.onsuccess = () => { const g = r.result.transaction('kv').objectStore('kv').get('data'); g.onsuccess = () => res(g.result); }; })""")
async def putdata(pg, d):
    await pg.evaluate("""(d) => new Promise(res => { const r = indexedDB.open('vokabeltraining', 1); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').put(d, 'data'); t.oncomplete = () => res(); }; })""", d)
async def day(pg, n):
    await pg.evaluate(f"localStorage.setItem('__off', String({n} * 86400000))")
    await pg.reload(); await pg.wait_for_timeout(500)

async def solve(pg, correct=True):
    await skip_intro(pg)
    q = pg.locator('#q')
    if await q.locator('button:has-text("Umdrehen")').count():
        await q.locator('button:has-text("Umdrehen")').click()
        names = ('Kannte ich schon', 'Noch nicht') if await q.get_by_role('button', name='Kannte ich schon').count() else ('Gewusst', 'Nicht gewusst')
        await q.get_by_role('button', name=names[0] if correct else names[1], exact=True).click(); return 'flash'
    ask = (await pg.inner_text('.ask')).strip().split('\n')[0].strip()
    ans = DIC.get(ask)
    if ask == 'Nochmal anhören':
        if await pg.locator('.noaudio').count(): await pg.locator('.noaudio').click()
        await pg.wait_for_timeout(80)
        ask = (await pg.locator('.ask.small').inner_text()).strip(); ans = DIC.get(ask)
    if ans is None: raise Exception('unknown ask ' + repr(ask))
    if await pg.locator('.opt').count():
        opts = await pg.locator('.opt').all_inner_texts()
        cand = [o for o in opts if (o == ans) == correct]
        if not cand: raise Exception('no option')
        await pg.locator('.opt', has_text=cand[0]).first.click(); return 'mc'
    if await pg.locator('#ti').count():
        await pg.fill('#ti', ans if correct else 'zzzz'); await pg.press('#ti', 'Enter'); return 'type'
    if await pg.locator('#pool .tok').count():
        pool = [x.strip() for x in await pg.locator('#pool .tok').all_inner_texts()]
        rest = ans.replace(' ', ''); pool = [t.replace(' ', '') for t in pool]; order = []
        while rest:
            cands = [(i, t) for i, t in enumerate(pool) if t and rest.startswith(t) and i not in [o[0] for o in order]]
            if not cands: raise Exception('cannot match tokens %r in %r' % (rest, pool))
            i, t = max(cands, key=lambda c: len(c[1])); order.append((i, t)); rest = rest[len(t):]
        if not correct: order.reverse()
        for i, t in order:
            await pg.locator('#pool .tok').nth(i).click()
        await pg.click('#bc'); return 'build'
    raise Exception('unknown question')

STAT = {'ans': 0, 'ok': 0, 'modes': {}}
async def run_session(pg, maxn=90):
    n = 0; ok = 0; res_pct = None
    while n < maxn and await pg.locator('#q').count():
        c = rng.random() >= WRONG
        m = await solve(pg, c); n += 1; ok += c
        STAT['modes'][m] = STAT['modes'].get(m, 0) + 1
        await pg.wait_for_timeout(100)
        nx = pg.locator('#nx')
        if await nx.count(): await nx.click(); await pg.wait_for_timeout(130)
    if await pg.locator('#q').count():       # still running: quit
        await pg.click('.runtop button:has-text("Beenden")'); await pg.wait_for_timeout(150)
        if await pg.locator('.modal').count(): await pg.click('.modal button:has-text("Beenden")')
        await pg.wait_for_timeout(300)
    t = await pg.inner_text('main') if await pg.locator('main').count() else ''
    m = re.search(r'(\d+)\s*%', t)
    return n, ok, (int(m.group(1)) if m else None), t[:80].replace('\n', ' | ')

import datetime
INTERVAL = [1, 1, 3, 7, 14, 30]
def sure(i, today):
    lv = i.get('level', 0)
    if not lv or not i.get('due') or i['due'] >= today: return lv
    over = (datetime.date.fromisoformat(today) - datetime.date.fromisoformat(i['due'])).days
    return max(0, lv - over // max(3, INTERVAL[min(5, lv)]))
OFFSET = 0   # simulated days since the start (set in the day loop)
def stats(d):
    b = next(x for x in d['books'] if x['id'] == BOOKID)
    its = [i for c in b['chapters'] for i in c['items']]
    prac = [i for i in its if not i.get('optional')]
    today = (datetime.date.today() + datetime.timedelta(days=OFFSET)).isoformat()
    P = lambda L: round(sum(sure(i, today) for i in L) / (5 * len(L)) * 100) if L else 0
    hist = [sum(1 for i in prac if i.get('level', 0) == k) for k in range(6)]
    return its, prac, P(its), P(prac), hist

async def main():
    global OFFSET
    async with async_playwright() as p:
        br = await p.chromium.launch(**LAUNCH)
        ctx = await br.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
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
        await pg.click('.wbook:has-text("%s")' % ('Best Shots' if BOOKID == 'en' else 'Découvertes'))
        await pg.click('.welcome button:has-text("Ja, manchmal")' if LRS else '.welcome button:has-text("Nein")'); await pg.wait_for_timeout(500)
        if BOOKID == 'fr':   # make sure the right book is current
            pass
        if OPT:
            d = await data(pg)
            b = next(x for x in d['books'] if x['id'] == BOOKID)
            for it in [i for c in b['chapters'] for i in c['items'] if i['kind'] == 'word'][:OPT]: it['optional'] = True
            await putdata(pg, d); await pg.reload(); await pg.wait_for_timeout(600)
        d = await data(pg); its, prac, pa, pp, hist = stats(d)
        log('START', NAME, 'items', len(its), 'practicable', len(prac), 'optional', len(its) - len(prac))
        # static check: can every entry that counts in the percentage be reached?
        if len(its) != len(prac):
            log('UNREACHABLE: %d optional entries count in the percentage but are never asked (max possible %d%%)' % (len(its) - len(prac), round(100 * len(prac) / len(its))))
        best = -1; stale = 0; result = None
        for dd in range(MAXDAYS):
            OFFSET = dd
            if dd: await day(pg, dd)
            sessions = []
            if MODE == 'today':
                for k in range(8):
                    await pg.goto(BASE + '#home'); await pg.wait_for_timeout(250)
                    if not await pg.locator('#todaybtn').count(): break
                    await pg.click('#todaybtn'); await pg.wait_for_timeout(250)
                    sessions.append(await run_session(pg))
            else:
                for k in range(3):
                    await pg.goto(BASE + '#setup'); await pg.wait_for_timeout(250)
                    await pg.click('.chip:has-text("20 Fragen")'); await pg.click('button:has-text("Los geht")'); await pg.wait_for_timeout(250)
                    sessions.append(await run_session(pg))
            await pg.goto(BASE + '#home'); await pg.wait_for_timeout(500)
            d = await data(pg); its, prac, pa, pp, hist = stats(d)
            ring = ''
            if await pg.locator('.ring b').count(): ring = (await pg.locator('.ring b').inner_text()).replace('\n', ' ')
            tot = sum(s[0] for s in sessions); okn = sum(s[1] for s in sessions)
            rp = [s[2] for s in sessions]
            log('DAY %2d sessions=%d answers=%d ok=%d | pct(all)=%d pct(practicable)=%d | levels0-5=%s | ring=%r | result%%=%s' % (dd, len(sessions), tot, okn, pa, pp, hist, ring, rp))
            sc = sum(i.get('level', 0) for i in prac)
            if pp >= 100: result = 'REACHED 100%% on day %d (ring: %s)' % (dd, ring); break
            if sc > best: best = sc; stale = 0
            else: stale += 1
            if False: result = 'x (displayed %d%%)' % pa; break
            if stale >= 45: result = 'ABORT: no progress for 45 days (displayed %d%%, levels %s)' % (pa, hist); break
        log('RESULT', result or 'ABORT: day limit %d reached (displayed %d%%, levels %s)' % (MAXDAYS, pa, hist))
        log('MODES', STAT['modes'], 'JSERRORS', errs[:3])
        # sample of items not at level 5
        low = [(i['term'], i.get('level', 0), i.get('miss', 0), i.get('due')) for i in prac if i.get('level', 0) < 5][:8]
        log('LOWEST', low)
        await br.close()
asyncio.run(main())
