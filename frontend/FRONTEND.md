# Frontend

The club's website: the public pages, the member dashboard and the admin area.
Next.js 16 (App Router), React 19, TypeScript and Tailwind CSS v4, talking to the
Spring Boot API in `../backend`.

## Running it

```bash
npm install
npm run dev      # localhost:3000
npm run lint     # CI runs this and the build on every push
npm run build
```

| Variable | What it does |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | Address of the API |
| `NEXT_PUBLIC_SITE_URL` | Public address of the site, no trailing slash. Used by share cards, `robots.txt` and `sitemap.xml`. Falls back to Vercel's production domain. |

Browser checks are in `tests/` and are run by hand. How to run them is at the top
of `tests/conftest.py`. `tests/test_contrast.py` needs no browser or server.
`tests/test_admin.py` answers for the API itself (`tests/admin_api.py`), so it needs no
account and writes nothing.

## Where things are

```
src/app/            routes; (dashboard) and (auth) are groups and do not change the URL
src/components/ui/  buttons, fields, sheets, dialogs, toasts, tables
src/components/site/ navbar, footer, page headers, leaderboard, profile
src/components/home/ sections of the home page
src/components/effects/ canvas effects and the hook that drives them
src/components/admin/ the admin: its frame (admin-shell), one component per section,
                    and the parts they share (ui.tsx)
src/lib/admin-sections.ts the admin's sections. The sidebar, page headers and the
                    command palette are all built from it
src/lib/            API clients, formatting, rank colours
public/club-intro.js the logo animation, a custom element with no dependencies
```

## Design

**Colour.** The logo's navy (`#002060`) is the ground of the site. On top of it each
section has a hue of its own, listed in `src/lib/site.ts` and `src/lib/admin-sections.ts`:
contests violet, practice green, leaderboard blue, events orange, calendar teal, blog
pink, Hall of Fame gold. A section wears it wherever it appears: its header, its links,
the menu, the home page and the admin.

`data-hue="violet"` on an element (or `hue` on `Section`) is all it takes. Inside it
`primary`, `ground` and `feature` are that hue, so write `text-primary` and `bg-ground`
and never name a colour. Things with no section get one from their name (`hueFor` in
`src/lib/hues.ts`): people without a photo, topics, blog posts. Event types have theirs
in `EVENT_HUES`.

Tokens are in `src/app/globals.css`; components never use raw hex values.

| Token | Use |
| --- | --- |
| `action` (gold) | The one main action on a screen. The default `Button`. |
| `primary` | Links, icons and what is selected, in the section's hue |
| `ground` | Behind a section's header, and quieter panels about it |
| `feature` | One panel a page may single out, such as the next event. White text |
| `medal` | First place |
| `cf-*`, `lc-*` | Codeforces ranks and LeetCode badges. Data only, never decoration. |
| `ok`, `warn`, `bad`, `info` | Status |

Dark is the default and is close to black. Text tokens reach 4.5:1 on every surface
in both themes, and `test_contrast.py` fails if a change breaks that.

**Type** is Funnel Display for headings and large figures, at medium weight, Geist for
everything else, and JetBrains Mono for code only. Sizes are `text-meta`, `text-body`
and `text-lead` for text. `cn` in `lib/utils.ts` has to know about any new size, or
tailwind-merge takes it for a colour and drops the real one.

**What makes it this club's site**, and worth keeping:

- the logo drawing itself on the first visit of a session, whichever page that is. Any
  click, scroll or Escape skips it
- the club's skyline on the home page: one tower of pixels for each rated member, in
  their rank colour, under an aurora (`home/club-skyline.tsx`)
- an algorithm running behind the header of every section, named in its corner. They are
  real implementations (`lib/algorithms.ts`); pass `algorithm` to `PageHeader`. Cells
  light up under the pointer, and a click on the header starts it over
- a cellular automaton for each blog post, grown from its address: its cover on the list
  and what runs behind its title (`lib/automaton.ts`, `effects/automaton-art.tsx`)
- pixels along the top edge from a click on a link until its page is up
  (`effects/nav-progress.tsx`). Pages are made per request, so this is what tells people
  their click was noticed
- section headers that come apart into pixels at their lower edge (`.header-ground`), and
  the row of every hue above the footer
- the dot-matrix countdown to the next round
- the rank ladder on the home page, and the podium for the leaderboard, contests, seasons
  and event winners
- members' banners behind their leaderboard rows (`lib/banner-art.ts`)
- the pixel field behind sign-in and the dotted wordmark
- the Hall of Fame polaroids and the events timeline that draws as you scroll
- page titles that decode themselves from symbols, figures that count up, and a burst of
  pixels when something is finished (`effects/decode.tsx`, `count-up.tsx`, `pixel-burst.ts`)
- cards that lean towards the pointer, panels lit by it, sections that rise into view
- the theme switch that opens as a circle from the button

When a page feels slow, make its effect cheaper. Do not remove it.

They are CSS or a 2D canvas. There is no WebGL and no animation library. Canvas
effects go through `effects/use-canvas-loop.ts`, which stops drawing off screen, in
a hidden tab and once settled, and draws a single still frame with reduced motion.

**Avoid:** small capitals above headings, gradient headings, glowing cards, arrows
after link text, and rows of dots between details.

## Worth knowing

- Screen-reader-only tables sit inside an `sr-only` div, and scrolling wrappers are
  `relative`. Without that the hidden element still widens or lengthens the page.
- The navbar and footer come from `components/site/site-chrome.tsx`, which leaves
  them out where a page has its own frame.
- Admin forms open in `FormSheet`, which is not a modal dialog on purpose: Cloudinary's
  uploader opens on the page body and could not be clicked behind one. It makes
  `#admin-frame` inert instead, so anything shown over a form has to be on the body.
- Avatars use `ui/avatar-image.tsx`, which falls back to initials when a picture is
  gone.
- Large photos go through `next/image` with a real `sizes`. The gallery shows
  thumbnails and loads the full photo only when it is opened.
- First-time visitors get dark whatever their system says (`enableSystem={false}`
  in `layout.tsx`).
