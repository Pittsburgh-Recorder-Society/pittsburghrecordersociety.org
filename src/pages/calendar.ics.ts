/**
 * `/calendar.ics`: the subscribable feed. One recurring event for the
 * Sunday meetings plus every collection event, so subscribers see themed
 * meetings and workshops as they are announced.
 */
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { serializeCalendar } from '../lib/ics';
import { buildToday, calendarFeed } from '../lib/site-events';
import { SOCIETY_NAME } from '../data/society';
import { absoluteUrl } from '../utils/url';

export const GET: APIRoute = async ({ site }) => {
  const events = await getCollection('events');
  const body = serializeCalendar(
    {
      name: SOCIETY_NAME,
      events: calendarFeed(
        events,
        buildToday(),
        (e) => absoluteUrl(`/events/${e.id}`, site),
        absoluteUrl('/meetings', site),
      ),
    },
    new Date(),
  );
  return new Response(body, { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } });
};
