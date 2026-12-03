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
