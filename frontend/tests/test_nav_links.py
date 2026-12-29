"""Every section can be reached from the menu, on a phone and on a desktop."""

SECTIONS = ["/contests", "/practice", "/leaderboard", "/events", "/calendar", "/blog",
            "/members", "/hall-of-fame", "/gallery", "/compete", "/compare", "/about"]


def test_menu_reaches_every_section_on_a_phone(open_page):
    page = open_page("/events", width=375, height=812)
    page.click("button[aria-label='Open menu']")
    sheet = page.locator("[data-slot='sheet-content']")
    sheet.wait_for()
    missing = [href for href in SECTIONS if not sheet.locator(f"a[href='{href}']").is_visible()]
    assert not missing, f"not in the menu: {missing}"
    assert sheet.locator("a[href*='github.com']").is_visible()


def test_header_reaches_every_section_on_a_desktop(open_page):
    page = open_page("/events")
    page.get_by_role("button", name="More", exact=True).click()
    missing = [href for href in SECTIONS if page.locator(f"a[href='{href}']:visible").count() == 0]
    assert not missing, f"not in the header: {missing}"


def test_keyboard_skips_to_the_content(open_page):
    page = open_page("/events", still=True)
    page.keyboard.press("Tab")
    assert page.evaluate("() => document.activeElement.getAttribute('href')") == "#main"


def test_each_section_wears_the_hue_its_menu_link_has(open_page):
    hue = "e => getComputedStyle(e).getPropertyValue('--primary').trim()"
    seen = set()
    for path in SECTIONS[:6]:
        page = open_page(path, still=True)
        link = page.locator(f"header nav a[href='{path}']").evaluate(hue)
        assert page.locator("main").evaluate(hue) == link, path
        ground = page.locator(".header-ground").first.evaluate("e => getComputedStyle(e).backgroundColor")
        assert ground != "rgba(0, 0, 0, 0)", path
        seen.add((link, ground))
    assert len(seen) == 6, "two sections in the header share a hue"
