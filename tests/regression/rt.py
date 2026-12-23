"""Shared runtime settings for the regression scripts (paths, browser launch)."""
import os, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
# Screenshots and temp files go here (not into the repo).
# Where the app runs. run.sh sets REG_BASE; the default port avoids the common 8765.
BASE = os.environ.get('REG_BASE', 'http://127.0.0.1:8791/')
OUT = os.environ.get('REG_OUT') or os.path.join(tempfile.gettempdir(), 'vokabel-regression')
os.makedirs(OUT, exist_ok=True)
# Optional: CHROME=/path/to/chrome to use a specific browser instead of Playwright's Chromium.
LAUNCH = {'headless': os.environ.get('HEADED') != '1'}
if os.environ.get('CHROME'):
    LAUNCH['executable_path'] = os.environ['CHROME']

async def skip_intro(pg, max_n=5):
    """Mix: move past "new word" cards (they are not questions). Returns how many were skipped."""
    n = 0
    while n < max_n and (await pg.locator('#introNext').count() or await pg.locator('#introShow').count()):
        if await pg.locator('#introShow').count(): await pg.click('#introShow'); await pg.wait_for_timeout(80)   # Heute dran: show the translation first
        await pg.click('#introNext'); await pg.wait_for_timeout(120); n += 1
    return n

async def advance(pg):
    """Go to the next question now instead of waiting for the app's auto-advance (and past "new word" cards)."""
    await pg.wait_for_timeout(100)
    if await pg.locator('#nx').count():
        await pg.click('#nx')
    await pg.wait_for_timeout(150)
    await skip_intro(pg)

async def parent_unlock(pg, base=None):
    base = base or BASE
    """Unlock the parents area: tap the version number in the settings 10 times (in-memory, lost on reload)."""
    await pg.goto(base + '#settings'); await pg.wait_for_timeout(300)
    for _ in range(10):
        await pg.click('#ver')
    await pg.wait_for_timeout(200)
