import { defineConfig, fontProviders } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { satteri } from '@astrojs/markdown-satteri';
import { baseLinksPlugin } from './src/lib/base-links';

/**
 * Until the custom domain is live the site is a GitHub Pages project site
 * under `/pittsburghrecordersociety.org/`. Setting the CUSTOM_DOMAIN
 * repository variable switches both `site` and `base` (see README).
 */
const isCustomDomain = (process.env['CUSTOM_DOMAIN'] ?? '') !== '';
const base = isCustomDomain ? '/' : '/pittsburghrecordersociety.org';

export default defineConfig({
  site: isCustomDomain ? 'https://pittsburghrecordersociety.org' : 'https://pittsburgh-recorder-society.github.io',
  base,
  trailingSlash: 'ignore',
  /*
   * Fonts are resolved from the @fontsource packages in node_modules
   * (`remote: false`), so the lockfile pins them and the build needs no
   * network. Astro writes only Latin woff2 files, emits the @font-face CSS
   * through <Font> in BaseLayout, and generates metric-adjusted fallback
   * faces so text does not jump when the web fonts arrive.
   */
  fonts: [
    {
      provider: fontProviders.npm({ remote: false }),
      name: 'IM Fell English',
      cssVariable: '--font-fell',
      weights: [400],
      styles: ['normal', 'italic'],
      subsets: ['latin'],
      fallbacks: ['Georgia', 'serif'],
    },
    {
      provider: fontProviders.npm({ remote: false }),
      name: 'Alegreya Sans',
      cssVariable: '--font-alegreya',
      weights: [400, 500, 700],
      styles: ['normal', 'italic'],
      subsets: ['latin'],
      fallbacks: ['system-ui', 'sans-serif'],
    },
  ],
  integrations: [sitemap({ filter: (page) => !page.includes('/admin/') })],
  markdown: {
    // Astro 7's default Markdown processor; see src/lib/base-links.ts.
    processor: satteri({ hastPlugins: [baseLinksPlugin(base)] }),
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
