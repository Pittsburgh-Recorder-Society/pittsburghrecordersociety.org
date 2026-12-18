/**
 * Turning content-collection events and the recurring meeting rule into
 * things pages show: sorted lists, "when" text, and calendar entries.
 *
 * Upcoming-versus-past is decided twice: once at build time (so the page is
 * right without JavaScript, and the site rebuilds daily in CI), and again
 * in the browser by `scripts/live-dates.ts` using the same `lastDay` value,
 * emitted as a `data-last-day` attribute.
 */
import type { CollectionEntry } from 'astro:content';
import {
  type CalendarDate,
  addDays,
  compareDates,
  formatDate,
  formatWallTime,
  formatWallTimeRange,
  matchesRule,
  nextOccurrence,
  occurrencesBetween,
  seasonContaining,
  toIsoDate,
  todayIn,
} from './calendar';
import { type EventTiming, type VEvent } from './ics';
import { unwrapAtBuild } from './result';
import { SOCIETY_NAME, TIME_ZONE, sundayMeetings, venueLine } from '../data/society';

export type SiteEvent = CollectionEntry<'events'>;
export type NewsPost = CollectionEntry<'blog'>;

/** Today's date in Pittsburgh at build time. */
export function buildToday(): CalendarDate {
  return unwrapAtBuild(todayIn(TIME_ZONE, new Date()), 'reading the build clock');
}

export function eventTiming(event: SiteEvent): EventTiming {
  const { date, endDate, startTime, endTime } = event.data;
  if (startTime !== undefined) {
    return endTime === undefined
      ? { kind: 'timed', date, start: startTime }
      : { kind: 'timed', date, start: startTime, end: endTime };
  }
  return { kind: 'all-day', first: date, last: endDate ?? date };
}

/** The last calendar day the event occupies; it is "past" from the day after. */
export function lastDay(timing: EventTiming): CalendarDate {
  return timing.kind === 'all-day' ? timing.last : timing.date;
}

export function firstDay(timing: EventTiming): CalendarDate {
  return timing.kind === 'all-day' ? timing.first : timing.date;
}

export function isPast(timing: EventTiming, today: CalendarDate): boolean {
  return compareDates(lastDay(timing), today) < 0;
}

/** "Sunday, April 19, 2026, 2:00 to 5:00 PM" or "July 10, 2027 to July 12, 2027". */
export function describeTiming(timing: EventTiming): string {
  switch (timing.kind) {
    case 'all-day':
      return compareDates(timing.first, timing.last) === 0
        ? formatDate(timing.first, 'full')
        : `${formatDate(timing.first, 'long')} to ${formatDate(timing.last, 'long')}`;
    case 'timed': {
      const clock =
        timing.end === undefined ? formatWallTime(timing.start) : formatWallTimeRange(timing.start, timing.end);
      return `${formatDate(timing.date, 'full')}, ${clock}`;
    }
  }
}

export function byDateAscending(a: SiteEvent, b: SiteEvent): number {
  return compareDates(firstDay(eventTiming(a)), firstDay(eventTiming(b)));
}

export function newestFirst(a: NewsPost, b: NewsPost): number {
  return compareDates(b.data.date, a.data.date);
}

/** Next Sunday meeting on or after `today`. */
export function nextMeeting(today: CalendarDate): CalendarDate {
  return nextOccurrence(sundayMeetings.rule, today);
}

/** The meetings of the season `today` falls in (or the upcoming one, in summer). */
export function seasonMeetings(today: CalendarDate): readonly CalendarDate[] {
  const season = seasonContaining(today, sundayMeetings.season);
  return occurrencesBetween(sundayMeetings.rule, season.start, season.end);
}

/**
 * Collection events that fall on a regular meeting day, keyed by ISO date,
 * so the season calendar can link "March 15" to its themed announcement.
 */
export function announcementsByDate(events: readonly SiteEvent[]): ReadonlyMap<string, SiteEvent> {
  return new Map(events.map((e) => [toIsoDate(firstDay(eventTiming(e))), e]));
}

// ---------------------------------------------------------------------------
// Calendar feed entries

export function eventToVEvent(event: SiteEvent, pageUrl: URL): VEvent {
  const { title, description, location } = event.data;
  return {
    uid: `event-${event.id}@pittsburghrecordersociety.org`,
    summary: title,
    description: `${description}\n\n${pageUrl.href}`,
    ...(location === undefined ? {} : { location }),
    url: pageUrl.href,
    timing: eventTiming(event),
  };
}

const MEETING_SERIES_UID = 'sunday-meeting@pittsburghrecordersociety.org';

/**
 * Every entry of the subscribable feed: the recurring meeting series, plus
 * each collection event. An event that falls on a series meeting day (a
 * themed meeting, the season finale) *replaces* that instance via
 * RECURRENCE-ID instead of appearing as a second entry on the same
 * afternoon. Events before the series starts, or on other days, are
 * standalone.
 */
export function calendarFeed(
  events: readonly SiteEvent[],
  today: CalendarDate,
  urlFor: (event: SiteEvent) => URL,
  meetingsUrl: URL,
): VEvent[] {
  const series = recurringMeetingVEvent(today, meetingsUrl);
  const seriesStart = firstDay(series.timing);
  const entries = events.map((event): VEvent => {
    const standalone = eventToVEvent(event, urlFor(event));
    const day = firstDay(standalone.timing);
    const onSeriesDay =
      standalone.timing.kind !== 'all-day' || compareDates(standalone.timing.first, standalone.timing.last) === 0;
    if (!onSeriesDay || !matchesRule(sundayMeetings.rule, day) || compareDates(day, seriesStart) < 0) {
      return standalone;
    }
    return {
      ...standalone,
      uid: MEETING_SERIES_UID,
      // Keep the series' hours unless the announcement gives its own.
      timing:
        standalone.timing.kind === 'timed'
          ? standalone.timing
          : { kind: 'timed', date: day, start: sundayMeetings.start, end: sundayMeetings.end },
      replacesInstance: { date: day, start: sundayMeetings.start },
    };
  });
  return [series, ...entries];
}

/**
 * The recurring Sunday meeting as one RRULE event, starting with the first
 * meeting of the current season so subscribers see the full season.
 */
export function recurringMeetingVEvent(today: CalendarDate, meetingsUrl: URL): VEvent {
  const season = seasonContaining(today, sundayMeetings.season);
  const first = nextOccurrence(sundayMeetings.rule, season.start);
  const program = sundayMeetings.segments
    .map((s) => {
      const clock = s.end === undefined ? formatWallTime(s.start) : formatWallTimeRange(s.start, s.end);
      return `${clock}: ${s.title} (${s.room.toLowerCase()})`;
    })
    .join('\n');
  return {
    uid: MEETING_SERIES_UID,
    summary: `${SOCIETY_NAME}: monthly meeting`,
    description: `${program}\n\nVisitors welcome. Details: ${meetingsUrl.href}`,
    location: venueLine(sundayMeetings.venue),
    url: meetingsUrl.href,
    timing: { kind: 'timed', date: first, start: sundayMeetings.start, end: sundayMeetings.end },
    recurrence: sundayMeetings.rule,
  };
}

/** One row of a "coming up" list: a special event or a plain meeting. */
export type UpcomingEntry =
  | { readonly kind: 'event'; readonly event: SiteEvent; readonly day: CalendarDate }
  | { readonly kind: 'meeting'; readonly day: CalendarDate };

/**
 * The next `limit` things happening: announced events merged with regular
 * meetings, in date order. A meeting that has its own announcement appears
 * once, as the announcement.
 */
export function comingUp(events: readonly SiteEvent[], today: CalendarDate, limit: number): UpcomingEntry[] {
  const upcomingEvents: UpcomingEntry[] = events
    .filter((e) => !isPast(eventTiming(e), today))
    .map((event) => ({ kind: 'event', event, day: firstDay(eventTiming(event)) }));
  const announced = new Set(upcomingEvents.map((e) => toIsoDate(e.day)));
  const meetings: UpcomingEntry[] = [];
  for (let d = nextOccurrence(sundayMeetings.rule, today); meetings.length < limit; ) {
    if (!announced.has(toIsoDate(d))) meetings.push({ kind: 'meeting', day: d });
    d = nextOccurrence(sundayMeetings.rule, addDays(d, 1));
  }
  return [...upcomingEvents, ...meetings].sort((a, b) => compareDates(a.day, b.day)).slice(0, limit);
}
