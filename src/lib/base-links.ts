/**
 * Sätteri hast plugin: prefix root-relative links in Markdown with the site
 * base path.
 *
 * Before a custom domain is configured the site is served from
 * `/pittsburghrecordersociety.org/`, so a member writing `[Contact us](/contact)`
 * in an event would link to a 404. Astro's `base` applies to routes, not to
 * links inside Markdown, so this plugin rewrites `href` (links) and `src`
 * (images) that start with a single `/`. Protocol-relative `//host` URLs,
 * external URLs, fragments, and already-prefixed paths are left alone.
 *
 * Astro 7 renders Markdown with Sätteri, whose plugins are visitor objects
 * filtered by tag name (they run partly in Rust), not unified/rehype
 * transformers; see `markdown.processor` in astro.config.ts.
 */
import { type HastPluginDefinition, defineHastPlugin } from 'satteri';

/** Pure rewrite rule, exported for tests. `base` is Astro's `base` option. */
export function withBase(base: string, value: string): string {
  const prefix = base.endsWith('/') ? base.slice(0, -1) : base;
  if (prefix === '' || !value.startsWith('/') || value.startsWith('//') || value.startsWith(`${prefix}/`)) {
    return value;
  }
  return `${prefix}${value}`;
}

const ATTRIBUTE_FOR_TAG = { a: 'href', img: 'src' } as const;
type LinkTag = keyof typeof ATTRIBUTE_FOR_TAG;
const isLinkTag = (tag: string): tag is LinkTag => tag in ATTRIBUTE_FOR_TAG;

export function baseLinksPlugin(base: string): HastPluginDefinition {
  return defineHastPlugin({
    name: 'prs-base-links',
    element: {
      filter: Object.keys(ATTRIBUTE_FOR_TAG),
      visit(node, ctx) {
        if (!isLinkTag(node.tagName)) return;
        const key = ATTRIBUTE_FOR_TAG[node.tagName];
        const value = node.properties?.[key];
        if (typeof value !== 'string') return;
        const rewritten = withBase(base, value);
        if (rewritten !== value) ctx.setProperty(node, key, rewritten);
      },
    },
  });
}
