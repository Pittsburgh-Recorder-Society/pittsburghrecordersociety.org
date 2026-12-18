/** `/rss.xml`: news posts, newest first, for feed readers. */
import rss from '@astrojs/rss';
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { newestFirst } from '../lib/site-events';
import { SOCIETY_NAME } from '../data/society';
import { absoluteUrl } from '../utils/url';

/** UTC midnight of the post's calendar date: RSS wants an instant. */
const pubDate = (d: { year: number; month: number; day: number }) => new Date(Date.UTC(d.year, d.month - 1, d.day));

export const GET: APIRoute = async ({ site }) => {
  const posts = (await getCollection('blog')).sort(newestFirst);
  return rss({
    title: `${SOCIETY_NAME} news`,
    description: 'News and announcements from the Pittsburgh Recorder Society.',
    site: absoluteUrl('/', site),
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: pubDate(post.data.date),
      link: absoluteUrl(`/blog/${post.id}`, site).href,
      ...(post.data.author === undefined ? {} : { author: post.data.author }),
    })),
  });
};
