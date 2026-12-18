/**
 * `/calendar/<event>.ics`: a single event, for "Add to my calendar".
 */
import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';
import { serializeCalendar } from '../../lib/ics';
import { type SiteEvent, eventToVEvent } from '../../lib/site-events';
import { absoluteUrl } from '../../utils/url';

export const getStaticPaths = (async () => {
  const events = await getCollection('events');
  return events.map((event) => ({ params: { slug: event.id }, props: { event } }));
}) satisfies GetStaticPaths;

export const GET: APIRoute<{ event: SiteEvent }> = ({ props, site }) => {
  const { event } = props;
  const body = serializeCalendar(
    { name: event.data.title, events: [eventToVEvent(event, absoluteUrl(`/events/${event.id}`, site))] },
    new Date(),
  );
  return new Response(body, { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } });
};
