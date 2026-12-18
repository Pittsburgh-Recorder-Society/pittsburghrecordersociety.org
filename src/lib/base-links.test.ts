import { describe, expect, it } from 'vitest';
import { markdownToHtml } from 'satteri';
import { baseLinksPlugin, withBase } from './base-links';

const BASE = '/pittsburghrecordersociety.org';

describe('withBase', () => {
  it('prefixes root-relative paths, with or without a trailing slash on the base', () => {
    expect(withBase(BASE, '/contact')).toBe(`${BASE}/contact`);
    expect(withBase(`${BASE}/`, '/contact')).toBe(`${BASE}/contact`);
  });

  it('leaves external, protocol-relative, relative, fragment, and already-based links alone', () => {
    for (const href of ['https://a.org/x', '//cdn.org/x', 'contact', '#top', `${BASE}/contact`]) {
      expect(withBase(BASE, href)).toBe(href);
    }
  });

  it('does nothing on a custom domain', () => {
    expect(withBase('/', '/contact')).toBe('/contact');
  });
});

describe('baseLinksPlugin in the real Sätteri pipeline', () => {
  it('rewrites Markdown links and images', async () => {
    const result = await markdownToHtml('[Contact us](/contact) and ![x](/images/a.png) and [ARS](https://americanrecorder.org)', {
      hastPlugins: [baseLinksPlugin(BASE)],
    });
    expect(result.html).toContain(`href="${BASE}/contact"`);
    expect(result.html).toContain(`src="${BASE}/images/a.png"`);
    expect(result.html).toContain('href="https://americanrecorder.org"');
  });
});
