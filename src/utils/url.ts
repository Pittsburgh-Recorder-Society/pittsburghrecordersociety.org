/**
 * Base-path-aware URL helpers.
 *
 * The site may be served from `/` (custom domain) or from
 * `/pittsburghrecordersociety.org/` (GitHub Pages project site). Every
 * internal link goes through `url()` so both work.
 */

/** A site-relative path such as `/meetings`, written without the base. */
export type SitePath = `/${string}`;

const BASE = import.meta.env.BASE_URL;
const NORMALIZED_BASE = BASE.endsWith('/') ? BASE : `${BASE}/`;

/** Prepend the configured base URL to an internal path. */
export function url(path: SitePath): string {
  return `${NORMALIZED_BASE}${path.slice(1)}`;
}

/** An absolute URL for feeds, calendars, and structured data. */
export function absoluteUrl(path: SitePath, site: URL | undefined): URL {
  if (site === undefined) throw new Error('astro.config `site` must be set to build absolute URLs');
  return new URL(url(path), site);
}

/** The current page's path with the base removed, without a trailing slash: `/events/x`. */
export function pathWithinSite(pathname: string): SitePath {
  const withoutBase = pathname.startsWith(NORMALIZED_BASE) ? pathname.slice(NORMALIZED_BASE.length - 1) : pathname;
  const trimmed = withoutBase.length > 1 ? withoutBase.replace(/\/+$/, '') : withoutBase;
  return (trimmed.startsWith('/') ? trimmed : `/${trimmed}`) as SitePath;
}

/**
 * Whether the navigation item for `section` should show as current.
 * `/` matches only the home page; other sections match themselves and
 * their children (`/events` matches `/events/april-2026-meeting`).
 */
export function isInSection(current: SitePath, section: SitePath): boolean {
  if (section === '/') return current === '/';
  return current === section || current.startsWith(`${section}/`);
}
