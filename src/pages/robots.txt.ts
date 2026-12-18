/**
 * `/robots.txt`, generated so the sitemap URL follows `site` and `base`.
 * Note: crawlers only read robots.txt at a domain's root, so this takes
 * effect once the custom domain is live.
 */
import type { APIRoute } from 'astro';
import { absoluteUrl } from '../utils/url';

export const GET: APIRoute = ({ site }) => {
  const lines = ['User-agent: *', `Disallow: ${absoluteUrl('/admin/', site).pathname}`, `Sitemap: ${absoluteUrl('/sitemap-index.xml', site).href}`];
  return new Response(`${lines.join('\n')}\n`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
