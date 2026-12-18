# Architecture

How the Pittsburgh Recorder Society site is put together, and the parts a newcomer is most likely to trip over.

## The shape of it

Astro builds a fully static site (no server) that GitHub Pages serves. Members write Markdown, by hand or through Decap CMS at `/admin/`. Everything else is TypeScript, checked with Astro's `strictest` tsconfig.

```
src/
  data/society.ts        Facts: venue, meeting rule and program, dues, contact. One place.
  data/resources.ts      The Resources page as data.
  data/leadership.json   Board members (About page).
  content/{blog,events}/ Markdown written by members.
  content.config.ts      Parses frontmatter into domain types (the input boundary).
  lib/calendar.ts        Calendar dates, wall times, recurrence, "today in Pittsburgh".
  lib/ics.ts             iCalendar model and serializer.
  lib/site-events.ts     Events and meetings as pages and feeds need them.
  lib/structured-data.ts schema.org JSON-LD.
  lib/base-links.ts      Markdown link fixer for the GitHub Pages base path.
  scripts/live-dates.ts  Browser script that keeps date-dependent HTML current.
  components/, layouts/, pages/
scripts/check-contrast.ts  WCAG contrast check over the design tokens.
```

## Dates: the one thing to understand

Meetings happen on *calendar dates* in Pittsburgh, at *wall-clock times* in Pittsburgh. JavaScript's `Date` is neither; it is an instant. The old site formatted frontmatter dates (UTC midnight) in the local time zone, so anyone west of UTC, including everyone in Pittsburgh, saw each event one day early.

The fix is a small domain model in `lib/calendar.ts`:

- `CalendarDate` is `{ year, month, day }`, built only by validating constructors (`calendarDate`, `parseIsoDate`, `fromUtcMidnight`). `Date` appears only inside the module, always in UTC, as a day counter.
- `WallTime` is `{ hour, minute }` parsed from `HH:MM`.
- `todayIn('America/New_York', instant)` answers "what date is it in Pittsburgh". At 10 PM Eastern the UTC date has already rolled over; this function does not.
- `MonthlyRule` is "the 3rd Sunday of September through May". `nextOccurrence` has no loop and no not-found case: every listed month has an occurrence next year, which is always after the start, so a candidate always exists.
- Seasons wrap the new year. In the summer break, `seasonContaining` returns the *upcoming* season, because that is what a visitor in July is planning for.

Frontmatter is parsed into these types in `content.config.ts`, so a typo like `endTime: "5pm"` fails the build with a message naming the file rather than publishing a wrong time.

Property tests (`calendar.test.ts`, fast-check) check the recurrence math against brute force, and example tests pin it to the dates the society actually published in spring 2026.

## Keeping a static site current

A static page can't know today's date, but "next meeting" and "upcoming events" depend on it. Two mechanisms work together:

1. **Daily rebuild.** CI runs on a schedule shortly after midnight Eastern, so the HTML, calendar feed, and JSON-LD are never more than a day stale.
2. **`scripts/live-dates.ts` in the browser.** It recomputes the same facts from the reader's clock (in Pittsburgh time) using the same `calendar.ts` code, and patches the page through data attributes (`data-next-meeting-date`, `data-meeting-day`, `data-last-day`, `data-event-list`, and others; the full list is at the top of the file). Without JavaScript, the build-time HTML is still right as of the last build.

## Calendar feeds

`/calendar.ics` is subscribable. It holds one recurring event (RRULE) for the Sunday meetings plus every collection event. When an announcement falls on a regular meeting day after the series starts (a themed meeting), it is written as a `RECURRENCE-ID` override with the series UID, *replacing* that afternoon's entry instead of duplicating it. `/calendar/<event>.ics` holds a single event for "Add to my calendar".

`lib/ics.ts` handles the RFC 5545 details: CRLF line endings, folding at 75 *octets* without splitting a UTF-8 character, TEXT escaping, exclusive all-day end dates, and a VTIMEZONE for `America/New_York`.

## Base path

Until the custom domain is live the site is served from `/pittsburghrecordersociety.org/`. Internal links in components go through `url()` in `utils/url.ts`. Links that members write in Markdown (`[Contact us](/contact)`) are rewritten by `lib/base-links.ts`. That is a **Sätteri** hast plugin: Astro 7's default Markdown processor runs filtered visitor objects, not unified/rehype transformers, so `markdown.rehypePlugins` no longer applies.

## Design system

The idea is a printed partbook from the era of consort music, set in Pittsburgh.

- **Type.** IM Fell English (display) revives the 17th-century Fell types. Alegreya Sans (body) is a humanist sans with calligraphic roots, set at 19px with a perfect-fourth heading scale for older readers.
- **Font loading.** Astro's Fonts API (`fonts` in `astro.config.ts`, `<Font>` in `BaseLayout.astro`) self-hosts the fonts, so no request goes to Google. The `npm` provider with `remote: false` reads the installed `@fontsource/*` packages. Those packages look unused (nothing imports them), but they are the font source, so keep them; the lockfile pins the font versions and the build needs no network. Astro emits only Latin woff2 faces, preloads body and display regular, and generates metric-adjusted fallback faces (Arial, Times New Roman) so text doesn't shift when the web fonts arrive. Astro names the variables `--font-alegreya` and `--font-fell`; `@theme inline` in `global.css` maps them to Tailwind's `font-body` and `font-display`. To add a weight or style, add it to `weights`/`styles` in the config, not as a CSS import.
- **Color.** Paper and vellum surfaces with ink text. Rubric red marks what printers marked in red: headings in definition lists, the current state, the drop cap on news posts. Pittsburgh black and gold is reserved for the one bold moment, the home page hero, where the next meeting date is set on a five-line staff.
- **Layout.** Left-aligned on one grid, text held to a ~66-character measure (`max-w-measure`). Rules and dividers separate list items; there are no card grids.
- **The staff.** `.staff` draws five lines with a gradient; `--staff-gap` and `--staff-color` tune it.
- **Contrast.** `npm run check:contrast` reads the tokens from `global.css` and fails below WCAG AA for every pairing the design uses. Add a pairing there when you introduce one.
- **Layers.** The typography plugin's `.prose` sits in Tailwind's `utilities` layer, which beats `components` regardless of specificity, so `.prose-prs` overrides are deliberately unlayered.

## Dependency pins and overrides

- `decap-server` is pinned exactly (see CLAUDE.md).
- `overrides` in `package.json` forces `@emnapi/core` and `@emnapi/runtime` to the version `@astrojs/astro2tsx` declares, inside its subtree. Without it, npm hoists `@napi-rs/wasm-runtime` beside an older `@emnapi/runtime`, the WASM module registers its exports with a different runtime instance, every export is `undefined`, and `astro check` dies with `convertToTsx is not a function`. Remove the override only after confirming that `node -e "import('@astrojs/astro2tsx').then(m => console.log(typeof m.convertToTsx))"` prints `function` without it.

## Decision records

Technology choices we evaluated, with the evidence and the conditions for revisiting them, live in `docs/decisions/`:

- [0001: Do not adopt Effect UI (for now)](decisions/0001-effect-ui.md)
