"""Every public page: no errors, nothing wider than the screen, one heading."""

import pytest

ROUTES = [
    "/", "/about", "/blog", "/calendar", "/compare", "/compete", "/compete/help",
    "/contests", "/events", "/gallery", "/gallery/batches", "/hall-of-fame",
    "/leaderboard", "/members", "/practice", "/privacy", "/login",
]

LAYOUT = """() => ({
    over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    headings: [...document.querySelectorAll('h1')].filter(h => h.innerText.trim()).length,
    footers: document.querySelectorAll('footer').length,
})"""

NAMES = """() => [
    ...[...document.querySelectorAll('img:not([alt])')].map(e => 'img without alt ' + e.src.slice(-60)),
    ...[...document.querySelectorAll('a[href], button')]
        .filter(e => !(e.innerText || e.textContent).trim() && !e.getAttribute('aria-label')
            && !e.getAttribute('aria-labelledby') && !e.querySelector('img[alt]:not([alt=""])'))
        .map(e => 'no name: ' + e.outerHTML.slice(0, 90)),
    ...[...document.querySelectorAll('input:not([type=hidden]), select, textarea')]
        .filter(e => !e.labels?.length && !e.getAttribute('aria-label'))
        .map(e => 'no label: ' + e.outerHTML.slice(0, 90)),
]"""


# A page about one thing is reached the way a visitor would: from the list it is on.
DETAILS = {
    "/events": "main li a[href^='/events/']",
    "/contests": "main h3 a[href^='/contests/']",
    "/contests#season": "main a[href^='/contests/seasons/']",
    "/blog": "main h2 a[href^='/blog/']",
    "/hall-of-fame": "main a[href^='/hall-of-fame/']",
    "/leaderboard": "main a[href^='/profile/']",
}


@pytest.mark.parametrize("listing", DETAILS)
def test_detail_page_is_sound(open_page, listing):
    page = open_page(listing, still=True)
    links = page.locator(DETAILS[listing])
    if not links.count():
        pytest.skip("nothing is listed there")
    check(open_page, links.first.get_attribute("href"))


@pytest.mark.parametrize("route", [*ROUTES, "/there-is-no-such-page"])
def test_page_is_sound(open_page, route):
    check(open_page, route)


def check(open_page, route):
    problems = []
    for theme, widths in (("dark", (360, 1440, 2560)), ("light", (390, 1440))):
        page = open_page(route, width=widths[0], theme=theme, still=True)
        for width in widths:
            page.set_viewport_size({"width": width, "height": 900})
            page.wait_for_timeout(300)
            found = page.evaluate(LAYOUT)
            where = f"{theme} {width}px"
            if found["over"] > 1:
                problems.append(f"{where}: {found['over']}px too wide")
            if found["headings"] != 1:
                problems.append(f"{where}: {found['headings']} h1 elements")
            if found["footers"] != (0 if route == "/login" else 1):
                problems.append(f"{where}: {found['footers']} footers")
        problems += [f"{theme}: {name}" for name in page.evaluate(NAMES)]
        problems += [f"{theme}: {error}" for error in page.errors]
    assert not problems, "\n".join(problems)
