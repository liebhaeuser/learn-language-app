import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rt import *
import asyncio, json, tempfile
exec(open(os.path.join(HERE, "phase2b.py")).read().split('\nasync def main(')[0])
# Backup file: save, load (replaces the data), reject foreign files; error boundary shows a calm page.
async def m():
    async with async_playwright() as p:
        b = await p.chromium.launch(**LAUNCH)
        ctx, pg, errs = await newpage(b, lrs=False)
        await pg.goto(BASE + '#settings'); await pg.wait_for_timeout(400)
        ok('B1 Karte Sicherung vorhanden', await pg.locator('#backup').count() == 1 and 'Noch keine Sicherung' in await pg.inner_text('#backup'))
        async with pg.expect_download() as dl:
            await pg.click('#backupSave')
        d = await dl.value
        path = os.path.join(tempfile.mkdtemp(), 'sicherung.json'); await d.save_as(path)
        j = json.load(open(path))
        ok('B2 Datei enthält App-Kennung und Bücher', j.get('app') == 'vokabeltraining' and len(j['data']['books']) >= 1 and d.suggested_filename.startswith('Vokabeltraining-Sicherung-'), d.suggested_filename)
        await pg.wait_for_timeout(300)
        ok('B3 Datum der letzten Sicherung', 'Letzte Sicherung:' in await pg.inner_text('#backup'))
        # change the saved file (more points) and load it
        j['data']['points'] = 4321
        json.dump(j, open(path, 'w'))
        await pg.set_input_files('#backupLoad', path); await pg.wait_for_timeout(300)
        await pg.click('.modal button:has-text("Laden")'); await pg.wait_for_timeout(600)
        ok('B4 Sicherung geladen: Punkte ersetzt', int(await pg.inner_text('#ptsN')) == 4321, await pg.inner_text('#ptsN'))
        # a foreign file is rejected, data stay
        bad = os.path.join(tempfile.mkdtemp(), 'x.json'); open(bad, 'w').write('{"hello": 1}')
        await pg.goto(BASE + '#settings'); await pg.wait_for_timeout(300)
        await pg.set_input_files('#backupLoad', bad); await pg.wait_for_timeout(400)
        ok('B5 fremde Datei wird abgelehnt', await pg.locator('.modal').count() == 0 and 'keine Sicherung' in await pg.locator('.toast').inner_text())
        ok('B6 Punkte unverändert', int(await pg.inner_text('#ptsN')) == 4321)
        ok('Z keine JS-Fehler', not errs, errs[:2])
        await b.close()
    print('\n'.join(res))
asyncio.run(m())
