"""The signature animations: they play, they get out of the way, and they stop."""

COUNT_FRAMES = """(() => {
  window.__frames = 0;
  const raf = window.requestAnimationFrame;
  window.requestAnimationFrame = (cb) => { window.__frames++; return raf.call(window, cb); };
})()"""

INTRO_HIDDEN = "() => document.querySelector('programming-club-intro').hidden"
INK = """() => {
  const c = [...document.querySelectorAll('main canvas')].at(-1);
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let n = 0;
  for (let i = 3; i < d.length; i += 40) if (d[i]) n++;
  return n;
}"""


def test_intro_plays_on_the_first_visit_whichever_page_it_is(open_page):
    for path in ("/", "/events"):
        page = open_page(path, intro=True)
        page.wait_for_function("() => !document.querySelector('programming-club-intro').hidden")
        page.wait_for_function(INTRO_HIDDEN, timeout=8000)
        assert page.evaluate("() => document.documentElement.dataset.intro") is None, "the page is still held back"
        page.reload()
        assert page.evaluate(INTRO_HIDDEN), f"{path}: played again in the same session"


def test_intro_can_be_skipped_and_respects_reduced_motion(open_page):
    page = open_page("/", intro=True)
    page.wait_for_function("() => document.documentElement.dataset.intro === 'playing'")
    page.mouse.click(700, 500)
    page.wait_for_function(INTRO_HIDDEN, timeout=600)
    assert not page.evaluate("() => document.getElementById('main').inert"), "the page stayed inert"
    assert open_page("/", still=True, intro=True).evaluate(INTRO_HIDDEN)


def test_page_appears_without_the_intro_script(open_page):
    page = open_page("/about")
    page.evaluate("() => sessionStorage.clear()")
    page.context.add_init_script("sessionStorage.clear()")
    held = []
    page.route("**/club-intro.js", held.append)
    page.goto(page.url, wait_until="domcontentloaded")
    assert page.evaluate("() => document.documentElement.dataset.intro") == "wait"
    page.wait_for_function("() => !document.documentElement.dataset.intro", timeout=4000)
    held[0].continue_()
    page.wait_for_function("() => customElements.get('programming-club-intro')")
    assert page.evaluate(INTRO_HIDDEN), "it covered a page already in use"


def test_skyline_shows_whose_tower_it_is_and_leads_to_them(open_page):
    page = open_page("/")
    page.wait_for_timeout(2800)
    page.mouse.move(1425, 700)
    page.mouse.move(1428, 705)
    page.wait_for_selector("[aria-hidden] > p >> text=/\\d{3,4}$/")
    page.mouse.click(1428, 705)
    page.wait_for_url("**/profile/*")


def test_countdown_runs(open_page):
    page = open_page("/calendar")
    timer = page.locator("[role=timer]")
    timer.locator("text=seconds").wait_for()
    first = timer.inner_text()
    page.wait_for_timeout(2100)
    assert timer.inner_text() != first


def test_every_section_runs_an_algorithm(open_page):
    for path in ("/leaderboard", "/practice", "/contests", "/events", "/blog", "/members", "/hall-of-fame",
                 "/about", "/gallery", "/compare", "/compete", "/calendar"):
        page = open_page(path, still=True)
        page.wait_for_function(f"() => ({INK.replace("[...document.querySelectorAll('main canvas')].at(-1)", "document.querySelector('main header canvas')")})() > 20", timeout=5000)
        page.context.close()


def test_wordmark_rests_when_settled_and_draws_once_when_still(open_page):
    page = open_page("/", still=True)
    page.locator("main canvas").last.scroll_into_view_if_needed()
    page.wait_for_function(f"() => ({INK})() > 500", timeout=5000)

    page = open_page("/")
    page.evaluate(COUNT_FRAMES)
    page.locator("main canvas").last.scroll_into_view_if_needed()
    page.wait_for_timeout(4500)
    settled = page.evaluate("() => window.__frames")
    page.wait_for_timeout(1000)
    assert settled > 20, "it never gathered"
    assert page.evaluate("() => window.__frames") - settled < 5, "it keeps drawing after settling"


def test_sign_in_background_moves_slowly_and_stops_when_still(open_page):
    page = open_page("/login", still=True)
    page.evaluate(COUNT_FRAMES)
    page.wait_for_timeout(800)
    assert page.evaluate("() => window.__frames") < 5
    assert page.evaluate(INK) > 100
