/**
 * schema.org JSON-LD builders. Search engines read these to show the
 * society's meeting dates, venue, and contact details directly in results.
 * BaseLayout adds the `@context`.
 */
import { type CalendarDate, toIsoDate, zonedDateTime } from './calendar';
import { type EventTiming } from './ics';
import { unwrapAtBuild } from './result';
import { MOTTO, SOCIETY_NAME, TIME_ZONE, type Venue, contact, links, sundayMeetings } from '../data/society';

type JsonLd = Record<string, unknown>;

function place(venue: Venue): JsonLd {
  return {
    '@type': 'Place',
    name: venue.name,
    address: {
      '@type': 'PostalAddress',
      streetAddress: venue.address.street,
      addressLocality: venue.address.locality,
      addressRegion: venue.address.region,
      postalCode: venue.address.postalCode,
      addressCountry: 'US',
    },
  };
}

export function organization(homeUrl: URL): JsonLd {
  return {
    '@type': 'Organization',
    name: SOCIETY_NAME,
    slogan: MOTTO,
    url: homeUrl.href,
    email: contact.email,
    telephone: contact.phone,
    sameAs: [links.facebook],
    parentOrganization: { '@type': 'Organization', name: 'American Recorder Society', url: links.ars },
  };
}

export function sundayMeetingEvent(date: CalendarDate, pageUrl: URL): JsonLd {
  const at = (t: typeof sundayMeetings.start) => unwrapAtBuild(zonedDateTime(date, t, TIME_ZONE), 'meeting time');
  return {
    '@type': 'Event',
    name: `${SOCIETY_NAME} monthly meeting`,
    startDate: at(sundayMeetings.start),
    endDate: at(sundayMeetings.end),
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: place(sundayMeetings.venue),
    description: 'Beginner coaching, a technique class, and group playing for recorder players of all levels. Visitors welcome.',
    isAccessibleForFree: true,
    organizer: { '@type': 'Organization', name: SOCIETY_NAME },
    url: pageUrl.href,
  };
}

function timingDates(timing: EventTiming): JsonLd {
  switch (timing.kind) {
    case 'all-day':
      return { startDate: toIsoDate(timing.first), endDate: toIsoDate(timing.last) };
    case 'timed': {
      const at = (t: typeof timing.start) => unwrapAtBuild(zonedDateTime(timing.date, t, TIME_ZONE), 'event time');
      return timing.end === undefined
        ? { startDate: at(timing.start) }
        : { startDate: at(timing.start), endDate: at(timing.end) };
    }
  }
}

export function contentEvent(
  title: string,
  description: string,
  timing: EventTiming,
  location: string | undefined,
  pageUrl: URL,
): JsonLd {
  return {
    '@type': 'Event',
    name: title,
    description,
    ...timingDates(timing),
    eventStatus: 'https://schema.org/EventScheduled',
    ...(location === undefined ? {} : { location: { '@type': 'Place', name: location, address: location } }),
    organizer: { '@type': 'Organization', name: SOCIETY_NAME },
    url: pageUrl.href,
  };
}
