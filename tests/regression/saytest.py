import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rt import *
import asyncio
exec(open(os.path.join(HERE, "phase2b.py")).read().split('\nasync def main(')[0])

# Log every utterance instead of speaking (Piper is blocked, so speech falls back to speechSynthesis).
SPY = """
(() => { const s = window.speechSynthesis; if (!s) return; window.__said = [];
  s.speak = u => { window.__said.push(u.text); setTimeout(() => { u.onend && u.onend(); }, 20); }; })();
"""
GRP = '[aria-label="Lösung nach der Antwort vorlesen"]'
said = lambda pg: pg.evaluate("window.__said.length")

async def one(pg, correct, prompt=False):
    """Answer one multiple choice question; returns how many utterances the answer itself caused."""
    if prompt:                               # foreign-language prompt: wait until the count stays unchanged for 0.8 s
        last, stable = -1, 0
        for _ in range(80):
            c = await said(pg)
            stable = stable + 1 if c == last else 0
            last = c
            if stable >= 8: break
            await pg.wait_for_timeout(100)
    await pg.wait_for_timeout(300)
    n0 = await said(pg)
    await solve(pg, correct)
    await pg.wait_for_timeout(300)          # auto-advance comes later (>= 1150 ms)
    n = await said(pg) - n0
    await advance(pg)
    return n


async def word_run(pg, dirn):
    """Start a multiple choice run whose first question is a single word (sentence questions are always asked
    in German, so the foreign prompt is not read aloud there and the answer rightly is)."""
    for _ in range(8):
        await setup(pg, mode='Multiple Choice', mins='20 Fragen', dirn=dirn)
        await pg.wait_for_timeout(150)
        ask = (await pg.inner_text('.ask')).strip().split('\n')[0].strip()
        if not ask.endswith(('.', '?', '!')): return
        await quit_run(pg)

async def pick(pg, label):
    await pg.goto(BASE + '#settings'); await pg.wait_for_timeout(300)
    await pg.click(f'{GRP} .chip:has-text("{label}")'); await pg.wait_for_timeout(200)

async def m():
    async with async_playwright() as p:
        b = await p.chromium.launch(**LAUNCH)
        ctx, pg, errs = await newpage(b, lrs=False)
        await pg.add_init_script(SPY); await pg.reload(); await pg.wait_for_timeout(600)
        await pg.goto(BASE + '#settings'); await pg.wait_for_timeout(300)
        ok('S1 Standard: "Immer" (Wort einmal pro Aufgabe zu hören)', await pg.locator(f'{GRP} .chip[aria-pressed="true"]:has-text("Immer")').count() == 1)
        await setup(pg, mode='Multiple Choice', mins='20 Fragen', dirn='Deutsch → Englisch')
        ok('S1b Standard, Deutsch → Englisch: richtige Antwort wird vorgelesen', await one(pg, True) == 1)
        await quit_run(pg)
        await word_run(pg, 'Englisch → Deutsch')
        r1c = await one(pg, True, True); ok('S1c Standard, Englisch → Deutsch: Wort nur einmal (schon als Frage gehört)', r1c == 0, r1c)
        await quit_run(pg)
        await pick(pg, 'Nur bei Fehlern')

        await setup(pg, mode='Multiple Choice', mins='20 Fragen', dirn='Deutsch → Englisch')
        ok('S2 nur bei Fehlern: richtig → kein Ton', await one(pg, True) == 0)
        ok('S3 nur bei Fehlern: falsch → Lösung vorgelesen', await one(pg, False) == 1)
        await quit_run(pg)

        await pick(pg, 'Immer')
        await setup(pg, mode='Multiple Choice', mins='20 Fragen', dirn='Deutsch → Englisch')
        ok('S4 immer: richtig → Lösung vorgelesen', await one(pg, True) == 1)
        await quit_run(pg)
        await word_run(pg, 'Englisch → Deutsch')
        ok('S5 immer: Wort schon als Frage gehört → nicht nochmal', await one(pg, True, True) == 0)
        await quit_run(pg)

        await pick(pg, 'Aus')
        await setup(pg, mode='Multiple Choice', mins='20 Fragen', dirn='Deutsch → Englisch')
        ok('S6 aus: falsch → kein Ton', await one(pg, False) == 0)
        await quit_run(pg)
        d = await data(pg)
        ok('S7 Einstellung gespeichert', d['settings'].get('sayAnswer') == 'off', d['settings'].get('sayAnswer'))
        ok('Z1 keine JS-Fehler', not errs, errs[:2])

        # LRS: the solution is always read aloud by default (expert recommendation)
        ctx2, pg2, errs2 = await newpage(b, lrs=True)
        await pg2.goto(BASE + '#settings'); await pg2.wait_for_timeout(300)
        ok('S8 LRS: Standard "Immer"', await pg2.locator(f'{GRP} .chip[aria-pressed="true"]:has-text("Immer")').count() == 1)
        ok('Z2 keine JS-Fehler (LRS)', not errs2, errs2[:2])
        await b.close()
    print('\n'.join(res))
asyncio.run(m())
