"""Browser checks against a running site.

    pip install pytest playwright && playwright install chromium
    npm run build && npm start        # in another terminal
    pytest tests

BASE_URL points them at another address. CHROMIUM names a browser to use instead
of the one Playwright installs.
"""

import os

import pytest
from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("BASE_URL", "http://localhost:3000").rstrip("/")


@pytest.fixture(scope="session")
def browser():
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("CHROMIUM") or None)
        yield b
        b.close()


@pytest.fixture
def open_page(browser):
    """Opens a path in a fresh context, and closes it afterwards."""
    contexts = []

    def _open(path, width=1440, height=900, theme="dark", still=False, intro=False, api=None):
        """`api` is a tests/admin_api.py FakeApi: it signs the page in and answers for the server."""
        context = browser.new_context(
            viewport={"width": width, "height": height},
            reduced_motion="reduce" if still else "no-preference",
        )
        contexts.append(context)
        context.add_init_script(f"localStorage.setItem('theme', '{theme}')")
        if not intro:
            context.add_init_script("sessionStorage.setItem('programming-club:intro:v2', '1')")
        if api:
            api.attach(context)
        page = context.new_page()
        page.errors = []
        page.on("pageerror", lambda e: page.errors.append(str(e)[:200]))
        page.on(
            "console",
            lambda m: page.errors.append(m.text[:200])
            if m.type == "error" and "Failed to load resource" not in m.text
            else None,
        )
        page.goto(BASE_URL + path, wait_until="load")
        return page

    yield _open
    for context in contexts:
        context.close()
