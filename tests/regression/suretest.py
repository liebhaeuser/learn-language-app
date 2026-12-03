import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rt import *
import asyncio, datetime
exec(open(os.path.join(HERE, "phase2b.py")).read().split('\nasync def main(')[0])

async def put(pg, d):
    await pg.evaluate("""(d) => new Promise(res => { const r = indexedDB.open('vokabeltraining', 1); r.onsuccess = () => { const tx = r.result.transaction('kv', 'readwrite'); tx.objectStore('kv').put(d, 'data'); tx.oncomplete = () => res(1); }; })""", d)

async def prep(b, level, due_days_ago):
    ctx, pg, errs = await newpage(b, lrs=False)
    await pg.goto(BASE); await pg.wait_for_timeout(500)
    d = await data(pg)
    bk = d['books'][1]
    t = datetime.date.today()
    for c in bk['chapters']:
        for i in c['items']:
            i['level'] = level; i['due'] = (t - datetime.timedelta(days=due_days_ago)).isoformat()
    await put(pg, d)
    await pg.reload(); await pg.wait_for_timeout(600)
    return ctx, pg, errs

async def ring(pg):
    await pg.goto(BASE + '#home'); await pg.wait_for_timeout(500)
    return (await pg.locator('.ring b').inner_text()).replace('\n', ' ')

async def m():
    async with async_playwright() as p:
        b = await p.chromium.launch(**LAUNCH)
        ctx, pg, errs = await prep(b, 4, 0)
        r = await ring(pg)
        ok('U1 pünktlich: Ring unverändert (4/5 = 80 %)', r.startswith('80%') and 'sicher' in r, r)
        await ctx.close()
        ctx, pg, errs = await prep(b, 4, 20)   # level 4: interval 14, 20 days overdue -> one step less
        r = await ring(pg)
        ok('U2 20 Tage überfällig: eine Stufe weniger (3/5 = 60 %)', r.startswith('60%'), r)
        await pg.goto(BASE + '#words'); await pg.wait_for_timeout(500)
        if not await pg.locator('.lv').count(): await pg.click('.tabs [data-tab=words]'); await pg.wait_for_timeout(400)
        fades = await pg.locator('.lv i.fade').count(); ons = await pg.locator('.lv i.on').count()
        ok('U3 Wörter: helle Punkte für nachgelassene Stufe', fades > 0 and ons > 0, (fades, ons))
        t = await pg.locator('.lv').first.get_attribute('title')
        ok('U4 Beschreibung nennt "bald wieder üben"', 'bald wieder üben' in (t or ''), t)
        d = await data(pg)
        ok('U5 gespeicherte Stufe bleibt 4', all(i['level'] == 4 for c in d['books'][1]['chapters'] for i in c['items']))
        await ctx.close()
        ctx, pg, errs = await prep(b, 1, 3)    # level 1: interval 1 -> step 3 days -> level 0
        r = await ring(pg)
        ok('U6 Stufe 1, 3 Tage überfällig: 0 %', r.startswith('0%'), r)
        ok('Z keine JS-Fehler', not errs, errs[:2])
        await ctx.close()
        print('\n'.join(res)); print(sum(r.startswith('FAIL') for r in res), 'FAIL of', len(res))
asyncio.run(m())
