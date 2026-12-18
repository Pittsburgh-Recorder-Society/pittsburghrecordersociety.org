# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Website for the Pittsburgh Recorder Society (pittsburghrecordersociety.org), replacing the abandoned WordPress site. The design references the Washington Recorder Society site (washingtonrecordersociety.org) for feature coverage.

## Commands

- `npm run dev`: Start local dev server
- `npm run dev:cms`: Start Decap CMS local proxy (run in a second terminal alongside `npm run dev`)
- `npm test`: Unit and property tests (vitest + fast-check) for `src/lib` and `src/utils`
- `npm run check:contrast`: WCAG contrast check over the color tokens in `src/styles/global.css`
- `npm run build`: Type-check (`astro check`, `strictest` tsconfig) and build static site to `dist/`
- `npm run verify`: All three of the above, as CI runs them
- `npm run preview`: Preview the built site locally

## Architecture

Read `docs/ARCHITECTURE.md` before changing anything date-related. Summary:

**Astro static site** with Tailwind CSS v4, deployed to GitHub Pages by GitHub Actions, rebuilt daily on a schedule.

- `src/data/society.ts` is the single source of truth for the venue, meeting rule and program, dues, and contact. Never retype these facts in a page.
- `src/lib/calendar.ts` models calendar dates and wall times; never format a JavaScript `Date` from content directly (that caused the old off-by-one-day bug). Frontmatter is parsed into these types in `src/content.config.ts`.
- `src/scripts/live-dates.ts` updates date-dependent HTML in the browser; components expose data attributes for it.
- `src/lib/ics.ts` and `src/pages/calendar.ics.ts` produce the subscribable calendar feed; `src/pages/rss.xml.ts` the news feed.
- `src/lib/base-links.ts` is a Sätteri hast plugin (Astro 7's default Markdown processor), not a rehype plugin.
- Layouts: `BaseLayout.astro` (shell, metadata, JSON-LD) and `PostLayout.astro` (news posts and event details).

## Design System

Tokens are in `src/styles/global.css` (Tailwind v4 `@theme`); the default palette is cleared, so only these exist:
- Surfaces `paper`, `vellum`, `rule`, `night`, `night-soft`; text `ink`, `ink-soft`, `ink-muted`; accents `rubric` (red), `rubric-soft`, `gold`, `gold-light`, `gold-deep`.
- Fonts: `font-display` (IM Fell English) and `font-body` (Alegreya Sans), loaded by Astro's Fonts API (`fonts` in `astro.config.ts`, `<Font>` in `BaseLayout.astro`) from the installed `@fontsource/*` packages. Those packages look unused but are the font source; don't remove them. Add weights in the config, not as CSS imports. Body text is 19px.
- Rubric red marks state and structure (current nav item, definition terms, drop caps). Black and gold appear only in the home hero and footer.
- Any new text/background pairing must be added to `scripts/check-contrast.ts`.

The header logo (`src/components/LogoMark.astro`, `public/favicon.svg`) is a placeholder until the official logo is delivered by a member artist.

## CMS

Decap CMS is configured at `public/admin/` (config in `public/admin/config.yml`). It provides a web-based editor at `/admin/` for non-technical members to create/edit blog posts and events.

**Dependency pin (do not "fix" this)**: `decap-server` is pinned to an exact version (currently `3.12.1`, whose
dependencies are real semver ranges) in `devDependencies`, deliberately not a `^` range. Version `3.11.1` was published from a pnpm monorepo with its
dependency specifiers left as the literal string `catalog:` (a pnpm workspace catalog feature). npm has no
`catalog:` protocol handler, so any `npm install` that resolves to 3.11.1 aborts with
`EUNSUPPORTEDPROTOCOL: Unsupported URL Type "catalog:"` while building the ideal tree, and the lockfile cannot
be regenerated. Because `npm ci` only replays the committed lockfile, CI can stay green while local installs
are broken, which makes this failure easy to misattribute to Astro or to the site code. Widen the pin only
after confirming a newer `decap-server` release lists real semver ranges:
`npm view decap-server@<version> dependencies`.

**Second override (do not remove casually)**: `overrides` in `package.json` pins `@emnapi/*` inside
`@astrojs/astro2tsx`'s subtree. Without it `astro check` crashes with `convertToTsx is not a function`; see
`docs/ARCHITECTURE.md`, "Dependency pins and overrides".

**Authentication**: The `config.yml` backend is set to `git-gateway` with `local_backend: true` for local dev. For production, DecapBridge URLs need to be configured (see TODO in `config.yml`). Date fields accept both `YYYY-MM-DD` (hand-written) and ISO timestamps (CMS-generated); both are read as the UTC calendar day. Event times are 24-hour `HH:MM` text so they always mean Pittsburgh time.

## Key Constraint

Non-technical society members should be able to contribute content (blog posts, event announcements). All content lives in Markdown files with simple frontmatter, editable via Decap CMS at `/admin/` or directly in the repository.

## Adding Content

New blog post: create `src/content/blog/<slug>.md` with frontmatter `title`, `date`, `description`.

New event: create `src/content/events/<slug>.md` with frontmatter `title`, `date`, `description`, and optionally `location`, `startTime`/`endTime` (24-hour `HH:MM`, single-day events), or `endDate` (multi-day, all-day events). An event on a regular meeting Sunday shows up on that date in the Meetings season calendar and replaces the plain meeting entry in the calendar feed.
