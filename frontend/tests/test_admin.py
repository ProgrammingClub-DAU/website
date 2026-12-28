"""The admin: every view is sound, and every action sends what it says it does."""

import re

import pytest
from admin_api import FakeApi
from playwright.sync_api import expect
from test_sweep import LAYOUT, NAMES

VIEWS = [
    "/admin", *(f"/admin?tab={tab}" for tab in (
        "members", "cpGroup", "events", "contests", "awards", "blogs", "galleries", "hallOfFame", "sync")),
    "/admin/events/1", "/admin/cp-practice/101",
]


@pytest.fixture
def admin(open_page):
    """Opens an admin page signed in, and returns it with the API behind it."""
    def _open(path, **options):
        api = FakeApi()
        page = open_page(path, still=True, api=api, **options)
        page.locator("h1").wait_for()
        return page, api
    return _open


def sent(page, api, method, path):
    """The body of a write, waiting for it to arrive."""
    for _ in range(50):
        for m, p, body in api.writes:
            if m == method and p == path:
                return body
        page.wait_for_timeout(100)
    raise AssertionError(f"no {method} {path}, only {[(m, p) for m, p, _ in api.writes]}")


@pytest.mark.parametrize("view", VIEWS)
def test_view_is_sound(admin, view):
    problems = []
    for theme, widths in (("dark", (360, 1024, 1440)), ("light", (390, 1440))):
        page, _ = admin(view, width=widths[0], theme=theme)
        for width in widths:
            page.set_viewport_size({"width": width, "height": 900})
            page.wait_for_timeout(300)
            found = page.evaluate(LAYOUT)
            if found["over"] > 1:
                problems.append(f"{theme} {width}px: {found['over']}px too wide")
            if found["headings"] != 1:
                problems.append(f"{theme} {width}px: {found['headings']} h1 elements")
        problems += [f"{theme}: {name}" for name in page.evaluate(NAMES)]
        problems += [f"{theme}: {error}" for error in page.errors]
        if page.get_by_text("could not be loaded").count():
            problems.append(f"{theme}: something could not be loaded")
    assert not problems, "\n".join(problems)


def test_only_admins_get_in(open_page):
    page = open_page("/admin", still=True)
    expect(page.get_by_text("Sign in to open the admin")).to_be_visible()
    page = open_page("/admin", still=True, api=FakeApi(role="ROLE_USER"))
    expect(page.get_by_text("This part is for the club's admins")).to_be_visible()


def test_sections_keep_their_address(admin):
    page, _ = admin("/admin")
    nav = page.get_by_role("navigation", name="Admin")
    nav.get_by_role("link", name="Events").click()
    expect(page.locator("h1")).to_have_text("Events")
    nav.get_by_role("link", name="Members").click()
    expect(page.locator("h1")).to_have_text("Members")
    page.go_back()
    expect(page.locator("h1")).to_have_text("Events")
    page.go_back()
    expect(page.locator("h1")).to_have_text("Hello, Asha")
    # What the overview offers opens ready to fill in, and does not reopen on its own.
    page.get_by_role("link", name="Plan an event").click()
    expect(page.get_by_role("dialog", name="Plan an event")).to_be_visible()
    expect(page).to_have_url(re.compile(r"/admin\?tab=events$"))


def test_command_palette_opens_sections(admin):
    page, _ = admin("/admin")
    page.keyboard.press("Control+k")
    page.get_by_placeholder("Find a page or a member").fill("admin sync")
    page.keyboard.press("Enter")
    expect(page.locator("h1")).to_have_text("Sync")


def test_menu_on_a_phone(admin):
    page, _ = admin("/admin", width=390)
    page.get_by_role("button", name="Admin menu").click()
    page.get_by_role("navigation", name="Admin").get_by_role("link", name="Weekly awards").click()
    expect(page.locator("h1")).to_have_text("Weekly awards")
    expect(page.get_by_role("navigation", name="Admin")).to_have_count(0)


def test_planning_an_event(admin):
    page, api = admin("/admin?tab=events")
    page.get_by_role("button", name="Plan an event").click()
    form = page.get_by_role("dialog", name="Plan an event")
    form.get_by_label("Title").fill("Winter round")
    form.get_by_label("Date and time").fill("2027-01-20T18:30")
    form.get_by_label("Place").fill("Lab 110")
    form.get_by_text("Contest link", exact=True).click()

    # Leaving with something typed asks first.
    page.keyboard.press("Escape")
    question = page.get_by_role("dialog", name="Leave without saving?")
    question.get_by_role("button", name="Cancel").click()
    expect(form.get_by_label("Title")).to_have_value("Winter round")
    # Escape in the question goes back to the form, and does not leave it.
    page.keyboard.press("Escape")
    expect(question).to_be_visible()
    page.keyboard.press("Escape")
    expect(question).to_have_count(0)
    expect(form.get_by_label("Title")).to_have_value("Winter round")

    form.get_by_role("button", name="Plan event").click()
    body = sent(page, api, "POST", "/api/events")
    # India's wall-clock time goes as typed, not turned into UTC.
    assert body["eventDate"] == "2027-01-20T18:30:00"
    assert body["showContestLink"] is True and body["showWinners"] is False
    expect(form).to_have_count(0)


def test_closing_and_deleting_an_event(admin):
    page, api = admin("/admin?tab=events")
    page.get_by_role("button", name="More for Spring round").click()
    page.get_by_role("menuitem", name="Mark as completed").click()
    page.get_by_role("dialog").get_by_role("button", name="Mark as completed").click()
    sent(page, api, "PUT", "/api/events/1/complete")

    expect(page.get_by_role("dialog")).to_have_count(0)
    page.get_by_role("button", name="More for Spring round").click()
    page.get_by_role("menuitem", name="Delete").click()
    question = page.get_by_role("dialog", name="Delete Spring round?")
    expect(question).to_contain_text("3 attendance records")
    delete = question.get_by_role("button", name="Delete event")
    expect(delete).to_be_disabled()
    question.get_by_role("textbox").fill("Spring round")
    delete.click()
    sent(page, api, "DELETE", "/api/events/1")


def test_changing_members(admin):
    page, api = admin("/admin?tab=members")
    page.get_by_label("Name, email or handle").fill("vikram")
    expect(page.get_by_role("button", name=re.compile("^More for"))).to_have_count(1)
    page.get_by_label("Vikram Shah's post").select_option("CONVENOR")
    assert sent(page, api, "PUT", "/api/users/101/club-role") == {"clubRole": "CONVENOR"}

    page.get_by_role("button", name="More for Vikram Shah").click()
    page.get_by_role("menuitem", name="Give admin access").click()
    page.get_by_role("dialog").get_by_role("button", name="Give access").click()
    assert sent(page, api, "PUT", "/api/users/101/role") == {"role": "ROLE_ADMIN"}

    # Nobody can lock themselves out.
    page.get_by_label("Name, email or handle").fill("asha")
    page.get_by_role("button", name="More for Asha Rao").click()
    for action in ("Remove admin access", "Delete account"):
        expect(page.get_by_role("menuitem", name=action)).to_have_attribute("aria-disabled", "true")


def test_checking_people_in(admin):
    page, api = admin("/admin/events/1")
    box = page.get_by_label("Student ID, email or name")
    box.fill("202401006")
    expect(page.get_by_text("Or press Enter.")).to_be_visible()
    box.press("Enter")
    assert sent(page, api, "POST", "/api/events/1/attendees") == {"userId": 106}
    expect(box).to_have_value("")
    expect(box).to_be_focused()

    page.get_by_role("button", name="RSVPs").click()
    page.get_by_label("All 3 not checked in yet").check()
    page.get_by_role("button", name="Check in 3").click()
    assert sorted(sent(page, api, "POST", "/api/events/1/registrations/mark-attended")["userIds"]) == [103, 104, 105]


def test_recording_winners(admin):
    page, api = admin("/admin/events/1")
    page.get_by_role("button", name="Winners").click()
    save = page.get_by_role("button", name="Save winners")
    expect(save).to_be_disabled()
    page.get_by_label("1st year, 1st place").select_option("101")
    page.get_by_label("Overall, 2nd place").select_option("102")
    # Somebody in their 2nd year is not offered for a 1st-year prize.
    assert page.get_by_label("1st year, 1st place").locator("option[value='102']").count() == 0
    save.click()
    assert sent(page, api, "PUT", "/api/events/1/winners")["winners"] == [
        {"category": "FIRST_YEAR", "position": 1, "userId": 101},
        {"category": "OVERALL", "position": 2, "userId": 102},
    ]


@pytest.mark.parametrize("text, contest, kind", [
    ("https://codeforces.com/contest/1843", 1843, "OFFICIAL"),
    ("https://codeforces.com/gym/724781", 724781, "GYM"),
    ("https://codeforces.com/group/a1B2/contest/612345", 612345, "GROUP"),
    ("724781", 724781, "GYM"),
])
def test_adding_a_round(admin, text, contest, kind):
    page, api = admin("/admin?tab=contests&new=1")
    form = page.get_by_role("dialog", name="Add a club round")
    form.get_by_label("Contest link or number").fill(text)
    form.get_by_role("button", name="Add round").click()
    assert sent(page, api, "POST", "/api/club-contests") == {"cfContestId": contest, "kind": kind, "seasonId": None}


def test_editing_a_season(admin):
    page, api = admin("/admin?tab=contests")
    page.get_by_role("button", name="Seasons").click()
    page.get_by_role("button", name="More for 2026-27").click()
    page.get_by_role("menuitem", name="Edit").click()
    form = page.get_by_role("dialog", name="Edit season")
    form.get_by_label("Rounds that count").fill("")
    form.get_by_role("button", name="Save changes").click()
    assert sent(page, api, "PUT", "/api/seasons/1")["countBest"] is None


def test_reviewing_posts(admin):
    page, api = admin("/admin?tab=blogs")
    page.get_by_role("button", name="Send back").click()
    form = page.get_by_role("dialog", name="Send back to the author")
    form.get_by_label("What needs to change").fill("Add the complexity.")
    form.get_by_role("button", name="Send back").click()
    assert sent(page, api, "POST", "/api/blogs/40/reject") == {"note": "Add the complexity."}
    expect(form).to_have_count(0)
    page.get_by_role("button", name="Publish").click()
    page.get_by_role("dialog").get_by_role("button", name="Publish").click()
    sent(page, api, "POST", "/api/blogs/40/publish")


def test_adding_photos_and_achievements(admin):
    page, api = admin("/admin?tab=galleries")
    page.get_by_label("Caption").fill("After the round")
    page.get_by_label("Or use a link to an image").fill("https://example.test/a.jpg")
    page.get_by_role("button", name="Add", exact=True).click()
    assert sent(page, api, "POST", "/api/events/2/photos") == {"imageUrl": "https://example.test/a.jpg", "caption": "After the round"}

    page, api = admin("/admin?tab=hallOfFame&new=1")
    form = page.get_by_role("dialog", name="Add an achievement")
    form.get_by_label("Heading").fill("First Candidate Master")
    form.get_by_role("button", name="Add a link").click()
    form.get_by_label("Link 1, name").fill("Profile")
    form.get_by_role("button", name="Add to Hall of Fame").click()
    expect(form.get_by_role("alert")).to_contain_text("https://")
    form.get_by_label("Link 1, address").fill("https://example.test/p")
    form.get_by_role("button", name="Add to Hall of Fame").click()
    body = sent(page, api, "POST", "/api/hall-of-fame")
    assert body["links"] == [{"label": "Profile", "url": "https://example.test/p"}] and body["photos"] == []


def test_practice_group(admin):
    page, api = admin("/admin?tab=cpGroup")
    page.get_by_role("button", name="Add students").click()
    form = page.get_by_role("dialog", name="Add students")
    form.get_by_label("Group batch").fill("2029")
    form.get_by_text("Rohan Patel").click()
    form.get_by_role("button", name="Add 1 student").click()
    assert sent(page, api, "POST", "/api/admin/cp-group/members") == {"userIds": [106], "batchYear": 2029}

    page, api = admin("/admin/cp-practice/101")
    page.get_by_label("Notes about Vikram Shah").fill("Needs graphs.")
    page.get_by_role("button", name="Save", exact=True).click()
    # Only what changed is sent.
    assert sent(page, api, "PATCH", "/api/admin/cp-group/members/101") == {"notes": "Needs graphs."}


def test_starting_a_sync_and_awards(admin):
    page, api = admin("/admin?tab=sync")
    expect(page.get_by_role("button", name="Run Codeforces solves now")).to_be_disabled()
    page.get_by_role("button", name="Run Codeforces ratings now").click()
    sent(page, api, "POST", "/api/admin/sync/CF_RATINGS")

    page, api = admin("/admin?tab=awards")
    # The week in progress has no awards yet, and the server refuses to make them.
    expect(page.get_by_role("button", name="Week after")).to_be_disabled()
    page.get_by_role("button", name="Recalculate").click()
    page.get_by_role("dialog").get_by_role("button", name="Recalculate").click()
    expect(page.get_by_text("The awards are up to date.")).to_be_visible()
