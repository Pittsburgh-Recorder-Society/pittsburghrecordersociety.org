# 0001: Do not adopt Effect UI (for now)

- **Status:** Decided: not adopted
- **Date:** 2026-12-17
- **Source read:** <https://ui.effect.website/> ("Introducing Effect UI", published Nov 26, 2026, updated Dec 2, 2026), fetched in a real browser on 2026-12-17
- **Revisit when:** see "When to reassess" below

## Question

Would [Effect UI](https://ui.effect.website/) be useful for the Pittsburgh Recorder Society website?

## What the source says

Everything in this section is taken from the page as read on 2026-12-17. It may have changed since.

- Effect UI is "a frontend library built on Effect and the Elm Architecture". Apps are built from self-contained Components, each with its own Model, Messages, update function and view; async work, cancellation and errors are handled with Effect.
- Status: "Effect UI is in public preview" and "still experimental", shared early so people "can try the APIs and help shape them".
- It ships inside the `effect` package from version 4.2.0, imported from `effect/ui`, `effect/ui/html` and `effect/ui/kit`. DevTools, terminal and native hosts are separate packages.
- Built in: typed routing, a query cache, shared state, server rendering and prerendering (via a Vite plugin), DevTools, testing harnesses, and 57 headless UI modules. It claims zero third-party runtime dependencies.
- Incremental adoption: a Component can be mounted into an existing DOM node or published as a custom element.
- Its own benchmark table ("Page load and memory", js-framework-benchmark app) lists compressed size: Vanilla JS 2.5 kB, Effect UI 52.8 kB, React 51.4 kB, Vue 23.3 kB, Svelte 9.7 kB, Solid 4.5 kB; first paint: Effect UI 381 ms, React 419 ms, Solid 68.2 ms.

## Assessment

This section is our analysis, not from the source.

**Not adopted.** Effect UI solves problems this site does not have, at a cost it does not need to pay.

1. **Almost no client-side UI.** The site is static Astro. Its entire browser JavaScript, measured in the build on 2026-12-17, is about 2.3 kB gzipped: `src/scripts/live-dates.ts` (about 2.0 kB) plus the header menu toggle. There is no async data fetching, no shared client state and no cancellation to manage, which are Effect UI's main strengths.
2. **Size.** By the source's own figure, the runtime alone (52.8 kB compressed) is roughly 20 times the site's current JavaScript. Most visitors are older members and newcomers, some on phones; every kilobyte counts against them with no feature in return.
3. **Maturity.** The library is an experimental public preview. A volunteer-maintained society site should depend only on stable APIs it can leave alone for years.
4. **No gap to fill.** What we do need is already covered: the typed date and recurrence model in `src/lib/calendar.ts`, Astro for routing and prerendering, and vitest plus fast-check for tests.

## When to reassess

Reopen this decision if any of these become true:

- The site gains a genuinely interactive application, for example a members-only directory, online membership and dues payment, a searchable music library, or event sign-ups with live availability.
- That application would use Effect on the server as well, so one programming model would span the stack.
- Effect UI leaves public preview with a stable API.

Even then, the first option to evaluate is mounting Effect UI Components *inside* individual Astro pages (the source describes mounting into an existing DOM node or a custom element), not replacing Astro. That this works smoothly with Astro's build is our inference and would need a prototype to confirm.
