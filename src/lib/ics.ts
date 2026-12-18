/**
 * iCalendar (RFC 5545) output: a typed model and its serializer.
 *
 * The site publishes `calendar.ics` (subscribe once, see every meeting and
 * event) and one `.ics` file per event ("Add to my calendar"). Pages build
 * `VCalendar` values; only `serializeCalendar` knows the wire format.
 *
 * Wire-format details a newcomer would otherwise trip over:
 * - Lines end in CRLF and are folded at 75 *octets* (UTF-8 bytes, not
 *   characters) by inserting CRLF + one space. Folding never splits a
 *   multi-byte character.
 * - TEXT values escape backslash, comma, semicolon, and newline.
 * - All-day events use `VALUE=DATE` with an *exclusive* end date.
 * - Timed events are anchored to `America/New_York` and the file carries a
 *   matching VTIMEZONE (the US rules in force since 2007), as RFC 5545
 *   requires for every TZID it references.
 */
import { type CalendarDate, type MonthlyRule, type WallTime, addDays, toIsoDate, wallTimeCompact } from './calendar';

/** When an event happens. */
export type EventTiming =
  | { readonly kind: 'all-day'; readonly first: CalendarDate; readonly last: CalendarDate }
  | {
      readonly kind: 'timed';
      readonly date: CalendarDate;
      readonly start: WallTime;
      /** Absent when the organizers announced only a start time; no end is invented. */
      readonly end?: WallTime;
    };

export interface VEvent {
  /** Globally unique and stable across rebuilds, so calendar apps update instead of duplicating. */
  readonly uid: string;
  readonly summary: string;
  readonly description?: string;
  readonly location?: string;
  readonly url?: string;
  readonly timing: EventTiming;
  readonly recurrence?: MonthlyRule;
  /**
   * Marks this event as a replacement for one instance of the recurring
   * event with the same `uid` (RFC 5545 RECURRENCE-ID), such as a themed
   * meeting replacing the plain monthly entry. Requires timed `timing`.
   */
  readonly replacesInstance?: { readonly date: CalendarDate; readonly start: WallTime };
}

export interface VCalendar {
  readonly name: string;
  readonly events: readonly VEvent[];
}

/** The serialized document, ready to serve as `text/calendar`. */
export type IcsDocument = string;

const CRLF = '\r\n';
const MAX_OCTETS = 75;
const TZID = 'America/New_York';
const PRODID = '-//Pittsburgh Recorder Society//Website//EN';
const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const;

const VTIMEZONE_NEW_YORK: readonly string[] = [
  'BEGIN:VTIMEZONE',
  `TZID:${TZID}`,
  'BEGIN:DAYLIGHT',
  'TZOFFSETFROM:-0500',
  'TZOFFSETTO:-0400',
  'TZNAME:EDT',
  'DTSTART:20070311T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'TZOFFSETFROM:-0400',
  'TZOFFSETTO:-0500',
  'TZNAME:EST',
  'DTSTART:20071104T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU',
  'END:STANDARD',
  'END:VTIMEZONE',
];

export function escapeText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Folds one content line at 75 octets without splitting a code point. */
export function foldLine(line: string): string {
  const encoder = new TextEncoder();
  const physical: string[] = [];
  let current = '';
  let currentOctets = 0;
  for (const char of line) {
    const octets = encoder.encode(char).length;
    // Continuation lines start with a space, which counts toward the limit.
    const limit = physical.length === 0 ? MAX_OCTETS : MAX_OCTETS - 1;
    if (currentOctets + octets > limit) {
      physical.push(current);
      current = '';
      currentOctets = 0;
    }
    current += char;
    currentOctets += octets;
  }
  physical.push(current);
  return physical.join(`${CRLF} `);
}

const compactDate = (d: CalendarDate) => toIsoDate(d).replaceAll('-', '');

function utcStamp(instant: Date): string {
  return `${instant.toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`;
}

function timingLines(timing: EventTiming): string[] {
  switch (timing.kind) {
    case 'all-day':
      return [
        `DTSTART;VALUE=DATE:${compactDate(timing.first)}`,
        `DTEND;VALUE=DATE:${compactDate(addDays(timing.last, 1))}`,
      ];
    case 'timed':
      return [
        `DTSTART;TZID=${TZID}:${compactDate(timing.date)}T${wallTimeCompact(timing.start)}`,
        ...(timing.end === undefined
          ? []
          : [`DTEND;TZID=${TZID}:${compactDate(timing.date)}T${wallTimeCompact(timing.end)}`]),
      ];
  }
}

function eventLines(event: VEvent, stamp: string): string[] {
  const lines = ['BEGIN:VEVENT', `UID:${event.uid}`, `DTSTAMP:${stamp}`, ...timingLines(event.timing)];
  if (event.replacesInstance !== undefined) {
    const { date, start } = event.replacesInstance;
    lines.push(`RECURRENCE-ID;TZID=${TZID}:${compactDate(date)}T${wallTimeCompact(start)}`);
  }
  if (event.recurrence !== undefined) {
    const { months, ordinal, weekday } = event.recurrence;
    lines.push(`RRULE:FREQ=MONTHLY;BYMONTH=${months.join(',')};BYDAY=${ordinal}${BYDAY[weekday]}`);
  }
  lines.push(`SUMMARY:${escapeText(event.summary)}`);
  if (event.description !== undefined) lines.push(`DESCRIPTION:${escapeText(event.description)}`);
  if (event.location !== undefined) lines.push(`LOCATION:${escapeText(event.location)}`);
  if (event.url !== undefined) lines.push(`URL:${event.url}`);
  lines.push('END:VEVENT');
  return lines;
}

/** `generatedAt` becomes every DTSTAMP; pass the build time. */
export function serializeCalendar(calendar: VCalendar, generatedAt: Date): IcsDocument {
  const stamp = utcStamp(generatedAt);
  const needsZone = calendar.events.some((e) => e.timing.kind === 'timed');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${PRODID}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText(calendar.name)}`,
    `X-WR-TIMEZONE:${TZID}`,
    ...(needsZone ? VTIMEZONE_NEW_YORK : []),
    ...calendar.events.flatMap((e) => eventLines(e, stamp)),
    'END:VCALENDAR',
  ];
  return lines.map(foldLine).join(CRLF) + CRLF;
}
