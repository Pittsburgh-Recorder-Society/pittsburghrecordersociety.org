/**
 * Calendar arithmetic for a society that meets on "the third Sunday of the
 * month, September through May".
 *
 * Design notes for newcomers:
 *
 * - A meeting date is a *calendar date* (year, month, day), not an instant.
 *   JavaScript's `Date` is an instant, and formatting one in the reader's or
 *   the build server's local time zone is the classic way to show "April 18"
 *   for a meeting on April 19. Everything here works on plain
 *   `CalendarDate` records; `Date` is used only internally, always in UTC,
 *   as a day-counting engine.
 * - "Today" is a question about a place, so `todayIn` asks for a time zone.
 *   The society is in Pittsburgh, so callers pass `America/New_York`.
 * - Recurrence is a `MonthlyRule` (weekday + ordinal + months). The
 *   `nextOccurrence` algorithm needs no loop bound or "not found" case:
 *   every listed month has an occurrence next year, which is always after
 *   the start date, so a candidate always exists.
 */
import { type Result, err, ok } from './result';

declare const brand: unique symbol;
/** Nominal typing for TypeScript: a `Brand<number, 'Year'>` is not a plain number. */
type Brand<T, B extends string> = T & { readonly [brand]: B };

/** A four-digit Gregorian year (1000 to 9999). `Date.UTC` misreads 0 to 99. */
export type Year = Brand<number, 'Year'>;
/** Month of the year, 1 = January. */
export type Month = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
/** Day of the month, valid for its year and month by construction. */
export type DayOfMonth = Brand<number, 'DayOfMonth'>;

export interface CalendarDate {
  readonly year: Year;
  readonly month: Month;
  readonly day: DayOfMonth;
}

/** `YYYY-MM-DD`, as produced by `toIsoDate`. */
export type IsoDate = Brand<string, 'IsoDate'>;

/** An IANA time zone name such as `America/New_York`. */
export type TimeZone = Brand<string, 'TimeZone'> | 'America/New_York';

export const Weekday = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
} as const;
export type Weekday = (typeof Weekday)[keyof typeof Weekday];

/** Which occurrence of a weekday in a month. 1 to 4 always exist; 5 may not. */
export type Ordinal = 1 | 2 | 3 | 4;

/** A non-empty, read-only array: `[first, ...rest]`. */
export type NonEmptyArray<T> = readonly [T, ...T[]];

/** "The `ordinal`th `weekday` of each of `months`." */
export interface MonthlyRule {
  readonly weekday: Weekday;
  readonly ordinal: Ordinal;
  readonly months: NonEmptyArray<Month>;
}

/** A season that wraps the new year, such as September through May. */
export interface SeasonShape {
  readonly firstMonth: Month;
  readonly lastMonth: Month;
}

export interface Season {
  readonly start: CalendarDate;
  readonly end: CalendarDate;
}

export type CalendarError =
  | { readonly kind: 'year-out-of-range'; readonly year: number }
  | { readonly kind: 'invalid-month'; readonly month: number }
  | { readonly kind: 'invalid-day'; readonly year: number; readonly month: number; readonly day: number }
  | { readonly kind: 'malformed-iso-date'; readonly input: string }
  | { readonly kind: 'invalid-instant' }
  | { readonly kind: 'unreadable-clock'; readonly timeZone: string };

const MIN_YEAR = 1000;
const MAX_YEAR = 9999;
const MS_PER_DAY = 86_400_000;

export function year(n: number): Result<Year, CalendarError> {
  return Number.isInteger(n) && n >= MIN_YEAR && n <= MAX_YEAR
    ? ok(n as Year)
    : err({ kind: 'year-out-of-range', year: n });
}

function month(n: number): Result<Month, CalendarError> {
  return Number.isInteger(n) && n >= 1 && n <= 12 ? ok(n as Month) : err({ kind: 'invalid-month', month: n });
}

function daysInMonth(y: Year, m: Month): number {
  // Day 0 of the following month is the last day of this one.
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** The validating constructor: the only way in from untrusted numbers. */
export function calendarDate(y: number, m: number, d: number): Result<CalendarDate, CalendarError> {
  const yr = year(y);
  if (!yr.ok) return yr;
  const mo = month(m);
  if (!mo.ok) return mo;
  if (!Number.isInteger(d) || d < 1 || d > daysInMonth(yr.value, mo.value)) {
    return err({ kind: 'invalid-day', year: y, month: m, day: d });
  }
  return ok({ year: yr.value, month: mo.value, day: d as DayOfMonth });
}

/** Milliseconds at UTC midnight of `d`; the internal day-counting engine. */
function utcMillis(d: CalendarDate): number {
  return Date.UTC(d.year, d.month - 1, d.day);
}

/**
 * Reads the UTC calendar fields of a `Date` that came from a JS engine
 * (already range-valid), so the result needs no re-validation.
 */
function fromValidUtcDate(date: Date): CalendarDate {
  return {
    year: date.getUTCFullYear() as Year,
    month: (date.getUTCMonth() + 1) as Month,
    day: date.getUTCDate() as DayOfMonth,
  };
}

/**
 * Interprets a content-collection date. YAML `2026-04-19` and the CMS's
 * `2026-04-19T00:00:00.000Z` both arrive as UTC midnight, so the UTC fields
 * are the date the author meant.
 */
export function fromUtcMidnight(date: Date): Result<CalendarDate, CalendarError> {
  if (Number.isNaN(date.valueOf())) return err({ kind: 'invalid-instant' });
  return calendarDate(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

export function parseIsoDate(input: string): Result<CalendarDate, CalendarError> {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input);
  if (match === null) return err({ kind: 'malformed-iso-date', input });
  const [, y, m, d] = match;
  return calendarDate(Number(y), Number(m), Number(d));
}

export function toIsoDate(d: CalendarDate): IsoDate {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.year}-${pad(d.month)}-${pad(d.day)}` as IsoDate;
}

export function weekdayOf(d: CalendarDate): Weekday {
  return new Date(utcMillis(d)).getUTCDay() as Weekday;
}

export function addDays(d: CalendarDate, days: number): CalendarDate {
  return fromValidUtcDate(new Date(utcMillis(d) + days * MS_PER_DAY));
}

export function compareDates(a: CalendarDate, b: CalendarDate): -1 | 0 | 1 {
  const diff = utcMillis(a) - utcMillis(b);
  return diff < 0 ? -1 : diff > 0 ? 1 : 0;
}

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function daysUntil(from: CalendarDate, to: CalendarDate): number {
  return Math.round((utcMillis(to) - utcMillis(from)) / MS_PER_DAY);
}

/**
 * How soon `target` is, in words a reader scans first: "Today",
 * "Tomorrow", "In 5 days". `undefined` for past dates or ones more than
 * two weeks away, where the full date alone reads better.
 */
export function soonPhrase(today: CalendarDate, target: CalendarDate): DisplayText | undefined {
  const days = daysUntil(today, target);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days > 1 && days <= 14) return `In ${days} days`;
  return undefined;
}

export function sameDate(a: CalendarDate, b: CalendarDate): boolean {
  return compareDates(a, b) === 0;
}

/**
 * The `ordinal`th `weekday` of a month. The largest possible day is
 * 1 + 6 + 7 * 3 = 28, which every month has, so this cannot fail.
 */
export function nthWeekdayOfMonth(y: Year, m: Month, weekday: Weekday, ordinal: Ordinal): CalendarDate {
  const first: CalendarDate = { year: y, month: m, day: 1 as DayOfMonth };
  const offset = (weekday - weekdayOf(first) + 7) % 7;
  return { year: y, month: m, day: (1 + offset + 7 * (ordinal - 1)) as DayOfMonth };
}

export function matchesRule(rule: MonthlyRule, d: CalendarDate): boolean {
  return rule.months.includes(d.month) && sameDate(d, nthWeekdayOfMonth(d.year, d.month, rule.weekday, rule.ordinal));
}

/**
 * The first occurrence on or after `start`.
 *
 * Candidates are each rule month in `start`'s year and in the following
 * year. The following-year candidate for `months[0]` is always after
 * `start`, so it seeds the search and no "not found" case exists.
 */
export function nextOccurrence(rule: MonthlyRule, start: CalendarDate): CalendarDate {
  const nextYear = (start.year + 1) as Year;
  let best = nthWeekdayOfMonth(nextYear, rule.months[0], rule.weekday, rule.ordinal);
  for (const m of rule.months) {
    for (const y of [start.year, nextYear]) {
      const candidate = nthWeekdayOfMonth(y, m, rule.weekday, rule.ordinal);
      if (compareDates(candidate, start) >= 0 && compareDates(candidate, best) < 0) best = candidate;
    }
  }
  return best;
}

/** Every occurrence in the inclusive range `[from, to]`, in date order. */
export function occurrencesBetween(rule: MonthlyRule, from: CalendarDate, to: CalendarDate): CalendarDate[] {
  const found: CalendarDate[] = [];
  for (let d = nextOccurrence(rule, from); compareDates(d, to) <= 0; d = nextOccurrence(rule, addDays(d, 1))) {
    found.push(d);
  }
  return found;
}

/**
 * The season that `d` falls in. Dates in the off-season (for a
 * September-to-May season, June through August) belong to the *upcoming*
 * season, because that is the one a visitor in July wants to plan for.
 */
export function seasonContaining(d: CalendarDate, shape: SeasonShape): Season {
  const startYear = d.month > shape.lastMonth ? d.year : ((d.year - 1) as Year);
  const endYear = (startYear + 1) as Year;
  return {
    start: { year: startYear, month: shape.firstMonth, day: 1 as DayOfMonth },
    end: { year: endYear, month: shape.lastMonth, day: daysInMonth(endYear, shape.lastMonth) as DayOfMonth },
  };
}

/** The calendar date at `instant` as seen on a wall calendar in `timeZone`. */
export function todayIn(timeZone: TimeZone, instant: Date): Result<CalendarDate, CalendarError> {
  if (Number.isNaN(instant.valueOf())) return err({ kind: 'invalid-instant' });
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(instant);
  const field = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value);
  const result = calendarDate(field('year'), field('month'), field('day'));
  return result.ok ? result : err({ kind: 'unreadable-clock', timeZone });
}

/** Display styles: `full` = "Sunday, April 19, 2026", `long` = "April 19, 2026", `short` = "Apr 19". */
export type DateStyle = 'full' | 'long' | 'month-day' | 'short';

const DATE_FORMATS: Record<DateStyle, Intl.DateTimeFormatOptions> = {
  full: { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' },
  long: { year: 'numeric', month: 'long', day: 'numeric' },
  'month-day': { weekday: 'long', month: 'long', day: 'numeric' },
  short: { month: 'short', day: 'numeric' },
};

/** Human-readable text for templates. */
export type DisplayText = string;

/**
 * Formats in UTC because `utcMillis` placed the date at UTC midnight; any
 * other zone could shift it to the previous day.
 */
export function formatDate(d: CalendarDate, style: DateStyle): DisplayText {
  return new Intl.DateTimeFormat('en-US', { ...DATE_FORMATS[style], timeZone: 'UTC' }).format(utcMillis(d));
}

export function monthName(d: CalendarDate, style: 'long' | 'short'): DisplayText {
  return new Intl.DateTimeFormat('en-US', { month: style, timeZone: 'UTC' }).format(utcMillis(d));
}

// ---------------------------------------------------------------------------
// Wall-clock times ("2:00 PM in Pittsburgh"), independent of any date.

export type Hour = Brand<number, 'Hour'>;
export type Minute = Brand<number, 'Minute'>;

export interface WallTime {
  readonly hour: Hour;
  readonly minute: Minute;
}

export type WallTimeError = { readonly kind: 'malformed-wall-time'; readonly input: string };

/** Parses strict 24-hour `HH:MM`, the format the CMS and frontmatter use. */
export function parseWallTime(input: string): Result<WallTime, WallTimeError> {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(input);
  if (match === null) return err({ kind: 'malformed-wall-time', input });
  return ok({ hour: Number(match[1]) as Hour, minute: Number(match[2]) as Minute });
}

export function compareWallTimes(a: WallTime, b: WallTime): number {
  return a.hour * 60 + a.minute - (b.hour * 60 + b.minute);
}

type Meridiem = 'AM' | 'PM';

function clockParts(t: WallTime): { readonly text: DisplayText; readonly meridiem: Meridiem } {
  const meridiem: Meridiem = t.hour < 12 ? 'AM' : 'PM';
  const hour12 = t.hour % 12 === 0 ? 12 : t.hour % 12;
  return { text: `${hour12}:${String(t.minute).padStart(2, '0')}`, meridiem };
}

export function formatWallTime(t: WallTime): DisplayText {
  const { text, meridiem } = clockParts(t);
  return `${text} ${meridiem}`;
}

/** "2:00 to 5:00 PM"; the meridiem is repeated only when it changes. */
export function formatWallTimeRange(start: WallTime, end: WallTime): DisplayText {
  const a = clockParts(start);
  const b = clockParts(end);
  return a.meridiem === b.meridiem
    ? `${a.text} to ${b.text} ${b.meridiem}`
    : `${a.text} ${a.meridiem} to ${b.text} ${b.meridiem}`;
}

/** `HHMMSS`, for iCalendar local times. */
export function wallTimeCompact(t: WallTime): string {
  return `${String(t.hour).padStart(2, '0')}${String(t.minute).padStart(2, '0')}00`;
}

/** ISO 8601 local date-time with offset: `2027-01-17T14:00:00-05:00`. */
export type IsoDateTime = Brand<string, 'IsoDateTime'>;

/**
 * The instant a Pittsburgh wall clock shows `time` on `date`, written with
 * its UTC offset (EST or EDT as appropriate) for schema.org markup.
 * The offset is read near that wall time (assuming UTC-5); US
 * transitions happen at 2 AM, far from any meeting time.
 */
export function zonedDateTime(date: CalendarDate, time: WallTime, timeZone: TimeZone): Result<IsoDateTime, CalendarError> {
  const probe = new Date(Date.UTC(date.year, date.month - 1, date.day, time.hour + 5, time.minute));
  const zoneName = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' })
    .formatToParts(probe)
    .find((p) => p.type === 'timeZoneName')?.value;
  const match = zoneName === undefined ? null : /^GMT(?:([+-]\d{2}):(\d{2}))?$/.exec(zoneName);
  if (match === null) return err({ kind: 'unreadable-clock', timeZone });
  const offset = match[1] === undefined ? '+00:00' : `${match[1]}:${match[2]}`;
  const hh = String(time.hour).padStart(2, '0');
  const mm = String(time.minute).padStart(2, '0');
  return ok(`${toIsoDate(date)}T${hh}:${mm}:00${offset}` as IsoDateTime);
}
