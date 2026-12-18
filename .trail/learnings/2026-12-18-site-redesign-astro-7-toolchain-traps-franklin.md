---
title: "Site redesign: Astro 7 toolchain traps and date model"
author: Franklin
date: 2026-12-18
branch: main
cost: { minutes: 1, tokens: 1647 }
id: l-df283499
scope: repo
status: active
src: agent
touches:
  - package.json
  - astro.config.ts
  - src/styles/global.css
  - src/content.config.ts
---

- `astro check` crashing with "convertToTsx is not a function" is NOT a site-code bug. @astrojs/language-server 2.17.x loads the WASM @astrojs/astro2tsx; npm hoists @napi-rs/wasm-runtime next to an older top-level @emnapi/runtime (1.11.x) while astro2tsx gets 2.0.0-beta.3, so napi registers exports on the wrong runtime instance and every export is undefined. Fixed with a scoped `overrides` entry in package.json for @astrojs/astro2tsx's @emnapi/core and @emnapi/runtime. Check before removing: `node -e "import('@astrojs/astro2tsx').then(m=>console.log(typeof m.convertToTsx))"` must print `function`.
- Astro 7 renders Markdown with Sätteri by default. `markdown.rehypePlugins` throws unless @astrojs/markdown-remark is installed; we did not take that route. Plugins are Sätteri visitor objects (`defineHastPlugin({ name, element: { filter: [tags], visit(node, ctx) { ctx.setProperty(...) } } })`) passed via `markdown.processor: satteri({ hastPlugins })`. Test them against the real `markdownToHtml` from 'satteri'.
- @tailwindcss/typography `.prose` sits in the `utilities` layer, so overrides inside `@layer components` silently lose (body text fell back to 16px). `.prose-prs` is deliberately unlayered.
- Content dates are UTC midnight instants. Formatting them in the local zone showed every event a day early in Pittsburgh. All dates now go through `CalendarDate` in src/lib/calendar.ts. Never call toLocaleDateString on a content date.
- The Google Maps embed with `maps.google.com/maps?q=<address>&output=embed` redirects to the keyless Embed API and pins the right building (verified in a browser). The old hand-made `pb=` URL had fabricated coordinates.
- Unresolved data question left for the society: the meetings page says Saturday sessions are the "3rd Saturday", but the March 2026 announcement's session was March 14, the 2nd Saturday (the day before the 3rd Sunday). Not computed anywhere until the society confirms.
