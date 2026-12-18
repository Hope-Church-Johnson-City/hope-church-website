# Hope Church website

www.hopejc.org, the public site for Hope Church (Johnson City, TN). A Vite +
React app pre-rendered to one static HTML file per page by `vite-react-ssg`,
hosted on Vercel. Repo: github.com/Hope-Church-Johnson-City/hope-church-website.

## Commands

```bash
npm install
npm run dev       # Vite dev server, http://localhost:5173 (uses the committed src/generated/*.json)
npm run build     # fetch CMS data, generate sitemap, pre-render to dist/
npm run preview
```

`npm run build` runs, in order: `scripts/gen-events.mjs`,
`scripts/gen-discover-hope.mjs`, `scripts/gen-announcement.mjs`,
`scripts/gen-sitemap.mjs`, `vite-react-ssg build`, `scripts/postbuild-404.mjs`.
Details are in DEPLOY.md.

## Pages

`src/nav.js` is the one list of pages (key to URL). `src/routes.jsx` wires each
URL to a component, and `src/seo.jsx` holds each page's title and description.
The sitemap is generated from `nav.js`.

Each route loads its page with `lazy: () => import(...)`, so the browser gets
one main script (React, the router, and the header, footer and announcement
bar in `shared.jsx` and `megaNav.jsx`) plus a small chunk for the page it is
on; the other pages' code loads only when a visitor goes there. Pre-rendering
is unchanged: every page's HTML is complete, and vite-react-ssg adds a
`modulepreload` link for the page's chunk. Keep the `import()` written out in
each route's `lazy` (vite-react-ssg reads it from there), and keep shared
pieces such as `PageHeader` in `shared.jsx` rather than a page file, so that
one page does not pull in another page's chunk.

| URL | Component file |
|---|---|
| `/` | `components/homepage.jsx` (`HomePage`) |
| `/visit` | `pages.jsx` (Connect Card embed, see below) |
| `/about`, `/team`, `/sermons`, `/events`, `/ministries`, `/give`, `/serve`, `/next-steps`, `/contact` | `pages.jsx` |
| `/events/<slug>` | `event-detail.jsx` (one pre-rendered page per event; web addresses in the description become links) |
| `/ministries/kids`, `linked56`, `students`, `college`, `women`, `men`, `worship`, `fueled-by-hope` | `ministry-*.jsx` |
| `/generations` | `generations.jsx` |
| `/life-groups`, `/missions`, `/connect`, `/discover-hope` | `getinvolved.jsx` |
| `/prayer`, `/get-help`, `/podcast`, `/podcast/finding-hope`, `/app`, `/download`, `/this-week` | `pages-extra.jsx` |
| `/privacy`, `/accessibility`, `/terms`, `/delete-account` | `pages-legal.jsx` |
| `/happybirthdayjesus` | `happy-birthday-jesus.jsx` (Hope Kids cake contest, December 2026; not in the menus; see below) |
| anything else | pre-rendered 404 (`dist/404.html`) |

`components/shared.jsx` has the header, footer and announcement bar. The header is a floating glass pill over the top of every page from the
start; the page's first block (hero or page header) runs to the top of the
window behind it, and `src/pillSpace.js` (with a copy in `index.html` for the
first paint) adds `--pill-space` to that block's top padding so nothing sits
under the pill. The Sundays strip above the header was removed on 2026-11-27;
the light/dark switch is in the pill and at the foot of the phone menu.
On desktop the header's nav is `components/megaNav.jsx`
(styles in `public/assets/mega-nav.css`): I'm New, About, Sermons, Ministries and
Get Involved open one shared panel that resizes and cross-fades between menus,
with the page dimmed behind it. The menus' links and wording are `MEGA_MENUS` in
that file. Below 881px the header is a floating glass pill, the menu button
turns into an X, and the menu opens out of the pill as a glass panel
(`MobileMegaNav`, the same menus as sections that slide open) with the page
dimmed behind it. `src/serviceTimes.jsx` holds the Sunday service times used across pages.
Navigation uses real `<a href>` links; routing is react-router. A link
with a `#section` (as the app's This Week rows use) lands on that section;
any other page change starts at the top. Old
`?page=...` links redirect to the clean URL.

Stylesheets, fonts and images are in `public/` and served as-is under `/assets`
and `/fonts`.

`index.html` loads the stylesheets in a fixed order and later files override
earlier ones, so keep the order. The header pill and both menus are styled in
`mega-nav.css` (loaded last); the rules for the old full-width header bar, its
Get Involved dropdown (`.nav-dropdown*`), the old phone menu groups
(`.mobile-menu-group*`) and the Sundays strip (`.sunday-strip*`) were deleted
on 2026-11-28, so `redesign-header-hero.css` now holds only the homepage hero
entrance.

Photos in `public/assets` are sized for the web, not straight off a camera: the
longest side is at most 2400px for full-bleed images (the Generations hero,
the Worship page background) and 1600px for everything else, saved as
progressive JPEG at quality 80 with the camera rotation applied and the
metadata stripped (the colour profile is kept). Do the same for a new photo
before adding it, keeping the file name its references use. Logos and icons
are left as they are.

Fonts: Gotham, in `public/fonts`. Each face has a `.woff2` (what browsers
load) next to the original `.otf` or `.TTF` (the fallback); the `@font-face`
rules are at the top of `public/assets/colors_and_type.css`, all with
`font-display: swap`. `index.html` preloads `Gotham-Ultra.woff2` (hero
headlines) and `GOTHAM-BOLD.woff2` (nav and buttons). A new face needs both
files: `python3 -m fontTools.ttLib.woff2 compress <font>` makes the WOFF2.

## Data from the CMS

The CMS is the Cloudflare Worker at `media.hopejc.org` (repo hope-church-cms).
Three things on the site come from its public JSON API. Each is fetched at
build time so the pre-rendered HTML has the content, then fetched again in the
browser so an edit shows before the next rebuild finishes.

| What | API | Build script | Baked into | Live fetch |
|---|---|---|---|---|
| Events (list and each event page) | `/api/public/calendar` | `gen-events.mjs` -> `src/generated/events.json` | `/events/<slug>` pages, sitemap | `components/event-detail.jsx` |
| Announcement bar | `/api/public/app-layout` (the `announcement` field, same document the apps read) | `gen-announcement.mjs` -> `src/generated/announcement.json` | every page | `src/announcement.jsx` |
| Next Discover Hope class | picked from the events file | `gen-discover-hope.mjs` -> `src/generated/discover-hope.json` | `/discover-hope` | `src/discoverHope.js` |

Notes:

- `gen-events` fetches upcoming events plus those that ended in the last 180
  days, so shared links to recent events keep their pre-rendered page. The
  sitemap lists upcoming events only. An event created after the last build has
  no static file; Vercel sends `/events/<slug>` to the Worker's own page until
  the next rebuild. That page uses `chrome/events.json` and the same markup as
  `event-detail.jsx` (keep the `ev-*` class names in step with the Worker's
  `calSiteEventPage`), so it looks like the built page.
- If the CMS cannot be reached, each script keeps the previous generated file
  and the build continues. The `src/generated/*.json` files are committed.
- `/this-week` reads `/api/public/app-layout` and the latest message from
  `/api/public/media` in the browser only. Its rows are white in
  `podcast-prayer.css`; the dark-mode colours are in `dark-mode.css`.
- The homepage "This week at Hope." block (`HomeThisWeek` in
  `components/homepage.jsx`, under the hero) is drawn like the app's Home
  This Week card (iOS `HomeWeek.swift`): a tinted band with the date from
  `thisWeek.updated`, a "See all" link to `/this-week` and the Sunday's
  message card (newest message from `/api/public/media?branch=messages&limit=1`,
  as on `/this-week`; hidden when there is none or `thisWeek.latest.enabled`
  is false); then the link rows (solid tiles in the app's colours, by icon
  name: notes blue, newsletter teal, prayer pink, give green, else navy); then
  "Coming up this week" with the event rows (ids `ev-*`, `no-*`,
  `all-events`), whose tile shows the day and time split off the title's
  "Sun 5:30pm · " prefix. An event with no prefix shows its glyph (the
  Christmas tree for `glyph: "christmas-tree"` or `tree` / `tree.fill`, else a
  calendar). "No ..." rows keep the amber Not meeting style. All of it is
  fetched in the browser only, so publishing This Week, or a calendar change
  (the CMS computes the event rows on each request), shows without a rebuild;
  a layout save does not need to mark the site stale. The pre-rendered HTML
  holds a placeholder card. The card shows the first four events (a "No ..."
  notice always shows) and, when more are left, a footer "See all N this week"
  to `/this-week`. On desktop the link rows are a 2x2 grid of compact tiles; on
  phones they are rows. Each event row can carry a tag, worked out in the
  browser from church time (America/New_York), so the pre-rendered HTML has
  none, and re-read every minute while the page is visible (`eventStatus`,
  `useChurchNow` in `src/thisWeek.jsx`). It uses the row's `startDate`,
  `startTime`, `endDate` and `endTime` from the CMS (HH:MM, church time), and
  only if `startDate` is missing falls back to the date on the event link and
  the time in the title. No tag for a "No ..." notice, a multi-day event
  (`endDate`) or a row with no `startTime`. Today: "Happening now" between
  start and end; "Today" if it started and has no end time; otherwise "This
  morning" (before 12:00), "This afternoon" (12:00-16:59) or "Tonight" (17:00
  on). Tomorrow, by the event's start: "Tomorrow morning", "Tomorrow
  afternoon" or "Tomorrow night". Later days have no tag. A row whose last day
  is before today, or that ended earlier today, is hidden. On a phone the tag
  sits on its own line under the title, so a change of tag never changes how
  the title wraps. `?previewNow=YYYY-MM-DDTHH:MM` sets church time, for QA and
  screenshots only.
  Time tiles show the time only, no am/pm. Desktop puts the section heading to
  the left of the card (at most 640px wide), with the app block under it
  (store badges from the existing App Band, and a QR code to `/download`, the
  page that sends a phone to the right store; `public/assets/app-download-qr.svg`
  is a static file, regenerate it if that URL changes); below 1024px the
  heading sits above the card and the app block is hidden, and on phones the
  card is full width with 16px gutters. Shared helpers are in
  `src/thisWeek.jsx`. `?previewThisWeek=empty` shows the empty state.
- The homepage hero checks `/api/public/live` in the browser once a minute
  (`src/liveStream.jsx`). While a Transmit broadcast is live and public on
  YouTube (never a private test or an unlisted one) it shows the YouTube player beside the headline and an "Open
  on YouTube" button; otherwise it is the normal hero. Nothing about it is
  baked in at build time, and a failed check counts as not live. Add
  `?previewLive=1` (placeholder player) or `?previewLive=<YouTube video id>`
  to preview it, and `?previewLive=off` to clear it. While the player is
  playing, the page posts to `/api/public/live/watching` every 30 seconds
  (`src/liveWatch.js`) so the booth board can show who is watching on the
  website: a random id per page load, no cookie, nothing stored, and
  previews are not counted.
- Sermon pages (`/sermons/<branch>/...`) and the CMS hosts (`media.`,
  `dashboard.`, `calendar.`, `analytics.hopejc.org`) are proxied to the Worker
  by `vercel.json` rewrites, so they are never stale. Sermon pages carry the
  site's own header and footer (2026-11-30): the build writes the pre-rendered
  header, footer and head styles to `dist/chrome/sermons.json` and
  `events.json` (`scripts/postbuild-chrome.mjs`), and builds `src/chrome.jsx`
  on its own to `/assets/site-chrome.js` (`vite.chrome.config.js`), which runs
  the same `SiteHeader` and `Footer` there. The Worker fetches
  `hopejc.org/chrome/sermons.json` (and `events.json` for a new event's page), so a header change reaches those pages with
  the next site deploy. Keep the file names: the Worker links them by name.
- `VITE_CMS_ORIGIN` overrides `https://media.hopejc.org` for local testing
  (This Week included).
- `/happybirthdayjesus` (Hope Kids' "Happy Birthday, Jesus!" cake contest,
  December 2026) reads `/api/public/cake-contest` in the browser only; the
  pre-rendered page is the intro and a loading card. The CMS decides the
  phase from its own dates: `submit` (through Dec 9) shows the entry form
  (family, kid names, optional cake name, phone or email, photo, and a hidden
  `website` honeypot), posted as multipart to `/entries`; the photo is
  redrawn in the browser at most 1600px on its long side as JPEG 0.85 first,
  and a photo the browser cannot open (some HEIC files) asks for a JPG or a
  screenshot. `between` and `closed` show one line. `vote` shows the cakes in
  a random order: tap a card to choose it, tap the photo to enlarge it, then
  phone or email and Vote (`/votes`, JSON) in a glass card that floats at the
  bottom of the screen, styled like the menu bar. Scrolling down shrinks the card
  to a small "Vote" pill (with the chosen family) so the photos show; tapping it,
  choosing a cake or reaching the end of the list opens it again. The card takes
  no room in the page (a 0px sticky bar it hangs from, and a spacer after the
  cakes), so folding it never moves the page; the end of the list is an
  IntersectionObserver on that spacer. A vote sets `hbj-voted-2026` in
  localStorage so a reload shows the thanks. Names come from the public and
  are only rendered as React text. If the API can't be reached (for example
  before the CMS side is deployed), the page falls back to the event's original
  entry method, emailing the photo, until the Dec 9 deadline.
  Styles in `public/assets/cake-contest.css`.
  Staff hide entries on the dashboard (`/cake-contest`); the CMS side is
  hope-church-automation `docs/cms/CAKE-CONTEST.md`. Safe to delete after the
  contest with its lines in `src/routes.jsx`, `src/nav.js`, `src/seo.jsx` and
  `index.html`.
- Add `?previewBanner` to see the announcement outside its window, or
  `?previewSignup=closed` for the Discover Hope "coming soon" state.
- `src/components/ServiceTimesModal.jsx` is a one-off popup announcing the
  new Sunday service times (8:00, 9:30 and 11:15am). It stops showing at
  2:00pm Eastern on Nov 1, 2026. `?previewServiceTimes` shows it any time.
  Safe to delete with its line in `src/routes.jsx`.

### What triggers a rebuild

When staff change an event or the announcement in the CMS, it sets
`app_settings.site_stale_at` in its database. The Worker's cron (every minute)
checks it: once edits have been quiet for 90 seconds, and the last build was at
least 5 minutes ago, it POSTs the Vercel deploy hook (Worker secret
`VERCEL_DEPLOY_HOOK`), records `site_build_at` and clears the mark. A failed
hook leaves the mark so the next tick retries. There is also one rebuild at
about 3 a.m. Eastern when nothing else has built in 20 hours, so pages that
depend on today's date stay current. Editing the CMS database with SQL does not
set `site_stale_at`; see DEPLOY.md.

## Forms

The Connect Card (`/visit`, `/connect`), Contact, Prayer Requests, Get Help's
benevolence form, the serve sign-ups and the Event Request form are Shepherd
pages (`shepherd.hopejc.org/forms/{slug}`). Which address each opens comes from
the CMS (dashboard.hopejc.org/forms, `GET /api/public/forms`), baked in by
`scripts/gen-forms.mjs` and fetched again on load by `src/forms.jsx`, which
looks each form up by key (`useFormUrl`, `FormLink`, `FormEmbed`). Shepherd
(0.381+) lets only hopejc.org and www.hopejc.org frame its
`/forms/{slug}/embed` page, so `FormEmbed` frames a Shepherd form there, sized
by the height messages the frame sends (only from `https://shepherd.hopejc.org`
and only from that frame; `src/form-embed.js`), with a thank-you line once it
is sent (scrolled into view) and a new-tab link under it. No `sandbox` on the
frame, like Shepherd's own snippet: it would silently break a new tab, a
confirm box, a redirect or a payment, and would not guard what people type.
A frame that sends no height within 12 seconds, while nobody is typing in it,
gives way to the card. The built page, a browser without scripts, localhost
and Vercel previews show a card with a button instead.
Church Center forms are framed as before. Submissions go to Shepherd,
not to this site. Giving is still Church Center. More in hope-church-automation
`docs/cms/FORMS.md`.

## Other embeds

Sermon library and most ministry calendars are Subsplash embeds
(`components/embeds.jsx`); the Events page and parts of the Sermons page use
`HopeCalendarEmbed` and `HopeCmsEmbed`, iframes of the CMS at
`media.hopejc.org`. Giving is the Church Center giving page in an iframe.
The Contact form opens the visitor's email client (`mailto:info@hopejc.org`).

## Motion

Calm and quick, nothing decorative: interactions take 180-260 ms, reveals about
520 ms, all on one curve. Only transform and opacity move (plus colour and
shadow on hover); there is no looping or auto-playing motion, parallax or
layout animation. Tokens are in `public/assets/colors_and_type.css`:
`--motion-ease`, `--motion-fast`, `--motion-base`, `--motion-reveal`,
`--motion-stagger`, `--motion-rise`. The rules are in `public/assets/motion.css`,
loaded last in `index.html`, so it overrides earlier hover rules without editing
them.

- **Scroll reveals** (`src/motion.js`, started from `Layout` in `routes.jsx`):
  section headers and cards (the `CARDS` list in that file), or a section's
  first container if it has none, fade up 14px once as they scroll in, with
  50 ms steps within a group. Below-the-fold images fade in as they load.
  Nothing on screen when the page loads is ever hidden, and the pre-rendered
  HTML and a no-JS page show everything: the hidden state is a `data-rv="pre"`
  attribute that only JS sets, and it is removed once the element has settled
  so its own hover transitions come back.
- **Opt out**: put `data-no-reveal` on an element or any ancestor. A new card
  type is added to `CARDS` in `src/motion.js`.
- **This Week card**: eases in when seen (`watchInView`, attribute `data-tw`),
  its rows rise in a stagger by their `--i` index, the tag pill pulses once.
- **Hero**: a 100 ms fade-up stagger, 860 ms in all. **Page change**: the main
  content fades in after a client-side navigation (`main[data-pt]`), never on
  the first load. Buttons, nav underline and mobile menu share the same feel
  (the desktop mega menu's motion is in `mega-nav.css`).
- **Reduced motion**: under `prefers-reduced-motion: reduce` the script does
  nothing and the CSS turns off every animation, transition and transform
  (content stays fully visible). Print shows everything too.
- The header pill keeps one size while scrolling; the old full-width bar's
  shrink-on-scroll rules were removed with that bar.

## Theme

The site follows the device's light/dark setting. There is no switch (the
header one was removed on 2026-12-13). Order: `?theme=` URL parameter (used by
embeds), device setting, then the local clock (dark 7 p.m. to 7 a.m.) only when
the device gives no setting. An inline script in `index.html` applies it before
first paint, follows the device if it changes while the page is open, and
clears the old saved choice (`hope_theme`) the switch used to write.

The pre-rendered HTML cannot know the visitor's setting, so anything that
depends on the visitor (the theme, saved settings, the clock, the window, live
data) renders what the build rendered first, then changes in a `useEffect`
(`useResolvedTheme` in `components/shared.jsx` does this for the theme). A
difference on that first render is a hydration mismatch (React errors #418
and #423), and React then throws the pre-rendered page away and draws it again.

## Other folders

- `public/admin` and `tina/`: generated TinaCMS files. Not used by the site's
  current editing flow; the CMS above is the source for dynamic content.
- `scripts/binary-assets/`: a base64 copy of one image.
- `vercel.json`: clean URLs, the Worker rewrites and redirects described above,
  the apex-to-www redirect, the `apple-app-site-association` content type, and
  the no-referrer, noindex, no-store headers on `/app/signin`.
  `transmit.hopejc.org` is the livestream volunteers' page: only `/stream` and
  `/stream/*` go to the Worker, and every other path redirects to `/stream`
  (the Worker's volunteer sign-in, docs/cms/TRANSMIT.md in the automation repo).
  `screens.hopejc.org` is the Screens phone remote: only `/remote` and
  `/remote/*` go to the Worker, and every other path redirects to `/remote`
  (Shepherd admins sign in there; docs/cms/SCREENS.md in the automation repo).

## App links

`public/.well-known/apple-app-site-association` (iOS) and `assetlinks.json`
(Android) let the Hope Church app open www.hopejc.org links itself. The iOS
file lists the paths the app takes; on Android the paths are in the app's
manifest, and `assetlinks.json` only names the app and its signing keys.

`/app/signin` is where Sign in with Shepherd sends people back to the app
(Shepherd's `hope-app` client, decided 2026-12-03, not yet live). The app
normally opens before the page loads. When it doesn't, `public/app/signin.html`,
a plain page outside the React app with no analytics, says to open the app and
clears the one-time code from the address. The iOS file also lists the app
under `webcredentials`, which iOS needs before a sign-in sheet can return to
the app through an https address.
