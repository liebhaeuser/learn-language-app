"""Shared runtime settings for the regression scripts (paths, browser launch)."""
import os, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
# Screenshots and temp files go here (not into the repo).
OUT = os.environ.get('REG_OUT') or os.path.join(tempfile.gettempdir(), 'vokabel-regression')
os.makedirs(OUT, exist_ok=True)
# Optional: CHROME=/path/to/chrome to use a specific browser instead of Playwright's Chromium.
LAUNCH = {'headless': os.environ.get('HEADED') != '1'}
if os.environ.get('CHROME'):
    LAUNCH['executable_path'] = os.environ['CHROME']

async def advance(pg):
    """Go to the next question now instead of waiting for the app's auto-advance."""
    await pg.wait_for_timeout(100)
    if await pg.locator('#nx').count():
        await pg.click('#nx')
    await pg.wait_for_timeout(150)

async def parent_unlock(pg, base='http://127.0.0.1:8765/'):
    """Unlock the parents area: tap the version number in the settings 10 times (in-memory, lost on reload)."""
    await pg.goto(base + '#settings'); await pg.wait_for_timeout(300)
    for _ in range(10):
        await pg.click('#ver')
    await pg.wait_for_timeout(200)
