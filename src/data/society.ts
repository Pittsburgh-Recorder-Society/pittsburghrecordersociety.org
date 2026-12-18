/**
 * Facts about the society, in one place.
 *
 * Before this module existed the venue address, meeting times, dues, and
 * contact details were retyped on five pages and had already drifted (the
 * home page omitted the technique class). Every page now reads from here,
 * so a change of venue or dues is a one-line edit.
 *
 * Values are parsed once, at module load during the build: a typo such as
 * "14:0" aborts the build instead of publishing a wrong time.
 */
import { type MonthlyRule, type SeasonShape, type WallTime, Weekday, parseWallTime } from '../lib/calendar';
import { unwrapAtBuild } from '../lib/result';

const at = (hhmm: string): WallTime => unwrapAtBuild(parseWallTime(hhmm), `society.ts time "${hhmm}"`);

export const SOCIETY_NAME = 'Pittsburgh Recorder Society';
export const MOTTO = 'Pastime with good company';
export const TIME_ZONE = 'America/New_York';

export interface PostalAddress {
  readonly street: string;
  readonly locality: string;
  readonly region: string;
  readonly postalCode: string;
}

export interface Venue {
  readonly name: string;
  /** What locals call the area; helps people who don't know street numbers. */
  readonly neighborhood: string;
  readonly address: PostalAddress;
}

export const sundayVenue: Venue = {
  name: 'First United Methodist Church of Pittsburgh',
  neighborhood: 'Shadyside',
  address: { street: '5401 Centre Avenue', locality: 'Pittsburgh', region: 'PA', postalCode: '15232' },
};

export function addressLine(a: PostalAddress): string {
  return `${a.street}, ${a.locality}, ${a.region} ${a.postalCode}`;
}

export function venueLine(v: Venue): string {
  return `${v.name}, ${addressLine(v.address)}`;
}

/** Google Maps URLs API (documented, keyless): search and directions. */
export function mapSearchUrl(v: Venue): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venueLine(v))}`;
}
export function directionsUrl(v: Venue): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(venueLine(v))}`;
}
export function mapEmbedUrl(v: Venue): string {
  return `https://maps.google.com/maps?q=${encodeURIComponent(venueLine(v))}&output=embed`;
}

/** One part of a meeting afternoon. `end` is absent when the program doesn't fix one. */
export interface Segment {
  readonly start: WallTime;
  readonly end?: WallTime;
  readonly title: string;
  readonly leader?: string;
  readonly room: string;
  readonly detail: string;
}

/** The beginners' hour, referenced by name in newcomer copy. */
export const beginnerSession: Segment & { readonly end: WallTime; readonly leader: string } = {
  start: at('14:00'),
  end: at('15:00'),
  title: 'Beginners and refreshers',
  leader: 'Fred Moyes',
  room: 'Chapel',
  detail:
    'Fundamentals for new and returning players: tone, fingering, reading music, and playing in a group. Supportive and no-pressure.',
};

export interface MeetingSeries {
  readonly title: string;
  readonly rule: MonthlyRule;
  readonly season: SeasonShape;
  readonly start: WallTime;
  readonly end: WallTime;
  readonly venue: Venue;
  readonly segments: readonly Segment[];
}

export const sundayMeetings: MeetingSeries = {
  title: 'Monthly Sunday meeting',
  rule: { weekday: Weekday.Sunday, ordinal: 3, months: [9, 10, 11, 12, 1, 2, 3, 4, 5] },
  season: { firstMonth: 9, lastMonth: 5 },
  start: at('14:00'),
  end: at('17:00'),
  venue: sundayVenue,
  segments: [
    beginnerSession,
    {
      start: at('14:30'),
      title: 'Technique class',
      leader: 'Mike Domain',
      room: 'Parlor',
      detail: 'For players who want to sharpen specific skills.',
    },
    {
      start: at('15:00'),
      end: at('17:00'),
      title: 'Group playing, all levels',
      room: 'Parlor',
      detail:
        'Everyone together for music from medieval to modern. Music is provided, with parts for all levels and instrument sizes.',
    },
  ],
};

export interface SaturdaySessions {
  readonly description: string;
  readonly start: WallTime;
  readonly end: WallTime;
  readonly locality: string;
}

export const saturdaySessions: SaturdaySessions = {
  description: '3rd Saturday of each month, September through May',
  start: at('10:00'),
  end: at('12:00'),
  locality: 'Allison Park',
};

/** Whole US dollars. */
export type Dollars = number & { readonly __unit: 'USD' };

export const dues = {
  adult: 30 as Dollars,
  student: 20 as Dollars,
} as const;

export interface Contact {
  readonly name: string;
  readonly role: string;
  readonly email: string;
  /** Display form; `phoneHref` is derived for `tel:` links. */
  readonly phone: string;
}

export const contact: Contact = {
  name: 'Helen Thornton',
  role: 'President',
  email: 'tharphappy@aol.com',
  phone: '412-418-3890',
};

export function phoneHref(c: Contact): string {
  return `tel:+1${c.phone.replace(/\D/g, '')}`;
}

export const links = {
  facebook: 'https://www.facebook.com/PittsburghRecorderSociety',
  ars: 'https://americanrecorder.org',
} as const;

export const whatToBring: readonly { readonly item: string; readonly note: string }[] = [
  { item: 'Your recorders', note: 'Any size is welcome: soprano, alto, tenor, bass, and others.' },
  { item: 'A music stand', note: 'We have a few extras, but bringing your own helps.' },
  { item: 'A pencil', note: 'For marking your part.' },
];
