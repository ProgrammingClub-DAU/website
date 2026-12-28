"""The signature animations: they play, they get out of the way, and they stop."""

COUNT_FRAMES = """(() => {
  window.__frames = 0;
  const raf = window.requestAnimationFrame;
  window.requestAnimationFrame = (cb) => { window.__frames++; return raf.call(window, cb); };
})()"""

INTRO_HIDDEN = "() => document.querySelector('programming-club-intro').hidden"
INK = """() => {
  const c = document.querySelector('main canvas');
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let n = 0;
  for (let i = 3; i < d.length; i += 40) if (d[i]) n++;
  return n;
}"""


def test_intro_plays_once_a_session_and_only_on_the_home_page(open_page):
    page = open_page("/")
    page.wait_for_function("() => !document.querySelector('programming-club-intro').hidden")
    page.wait_for_function(INTRO_HIDDEN, timeout=5000)
    page.reload()
    assert page.evaluate(INTRO_HIDDEN), "played again in the same session"
    assert open_page("/events").evaluate(INTRO_HIDDEN), "played away from the home page"


def test_intro_can_be_skipped_and_respects_reduced_motion(open_page):
    page = open_page("/")
    page.mouse.click(700, 500)
    page.wait_for_function(INTRO_HIDDEN, timeout=600)
    assert not page.evaluate("() => document.getElementById('main').inert"), "the page stayed inert"
    assert open_page("/", still=True).evaluate(INTRO_HIDDEN)


def test_intro_does_not_cover_a_page_that_is_already_up(open_page):
    page = open_page("/about")
    held = []
    page.route("**/club-intro.js", held.append)
    page.goto(page.url.replace("/about", "/"), wait_until="domcontentloaded")
    page.wait_for_function("() => performance.getEntriesByName('first-contentful-paint').length")
    page.wait_for_timeout(1000)
    held[0].continue_()
    page.wait_for_function("() => customElements.get('programming-club-intro')")
    assert page.evaluate(INTRO_HIDDEN)


def test_wordmark_rests_when_settled_and_draws_once_when_still(open_page):
    page = open_page("/", still=True)
    page.locator("main canvas").scroll_into_view_if_needed()
    page.wait_for_function(f"() => ({INK})() > 500", timeout=5000)

    page = open_page("/")
    page.wait_for_function(INTRO_HIDDEN, timeout=5000)
    page.evaluate(COUNT_FRAMES)
    page.locator("main canvas").scroll_into_view_if_needed()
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
