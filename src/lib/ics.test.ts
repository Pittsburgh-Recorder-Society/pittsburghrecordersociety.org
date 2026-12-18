/**
 * Tests for the iCalendar (RFC 5545) serializer.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { escapeText, foldLine, serializeCalendar, type VEvent } from './ics';
import { parseIsoDate, parseWallTime } from './calendar';
import { unwrapAtBuild } from './result';

const utf8Length = (s: string) => new TextEncoder().encode(s).length;

describe('foldLine', () => {
  it('keeps every physical line within 75 octets and unfolds back to the input', () => {
    fc.assert(
      fc.property(fc.string({ unit: 'grapheme', maxLength: 400 }), (s) => {
        const folded = foldLine(s);
        for (const line of folded.split('\r\n')) {
          expect(utf8Length(line)).toBeLessThanOrEqual(75);
        }
        expect(folded.replaceAll('\r\n ', '')).toBe(s);
      }),
    );
  });
});

describe('escapeText', () => {
  it('escapes the characters RFC 5545 reserves in TEXT values', () => {
    expect(escapeText('a, b; c\\d\ne')).toBe('a\\, b\\; c\\\\d\\ne');
  });
});

describe('serializeCalendar', () => {
  const date = unwrapAtBuild(parseIsoDate('2027-01-17'), 'test');
  const meeting: VEvent = {
    uid: 'meeting@example.org',
    summary: 'Monthly meeting',
    description: 'Bring a stand, a pencil, and your recorders.',
    location: '5401 Centre Avenue, Pittsburgh, PA 15232',
    url: 'https://example.org/meetings',
    timing: {
      kind: 'timed',
      date,
      start: unwrapAtBuild(parseWallTime('14:00'), 'test'),
      end: unwrapAtBuild(parseWallTime('17:00'), 'test'),
    },
    recurrence: { weekday: 0, ordinal: 3, months: [9, 10, 11, 12, 1, 2, 3, 4, 5] },
  };

  const text = serializeCalendar({ name: 'Test calendar', events: [meeting] }, new Date('2026-12-17T12:00:00Z'));

  it('uses CRLF line endings throughout', () => {
    expect(text.endsWith('\r\n')).toBe(true);
    expect(text.replaceAll('\r\n', '').includes('\n')).toBe(false);
  });

  it('anchors timed events to Eastern time with a VTIMEZONE', () => {
    expect(text).toContain('BEGIN:VTIMEZONE\r\nTZID:America/New_York');
    expect(text).toContain('DTSTART;TZID=America/New_York:20270117T140000');
    expect(text).toContain('DTEND;TZID=America/New_York:20270117T170000');
  });

  it('writes the recurrence rule', () => {
    expect(text).toContain('RRULE:FREQ=MONTHLY;BYMONTH=9,10,11,12,1,2,3,4,5;BYDAY=3SU');
  });

  it('writes all-day spans with an exclusive end date', () => {
    const workshop: VEvent = {
      uid: 'w@example.org',
      summary: 'Workshop',
      timing: {
        kind: 'all-day',
        first: unwrapAtBuild(parseIsoDate('2027-07-10'), 'test'),
        last: unwrapAtBuild(parseIsoDate('2027-07-12'), 'test'),
      },
    };
    const out = serializeCalendar({ name: 'x', events: [workshop] }, new Date(0));
    expect(out).toContain('DTSTART;VALUE=DATE:20270710');
    expect(out).toContain('DTEND;VALUE=DATE:20270713');
    expect(out).not.toContain('BEGIN:VTIMEZONE');
  });
});

describe('instance overrides', () => {
  it('writes RECURRENCE-ID with the series UID', () => {
    const date = unwrapAtBuild(parseIsoDate('2027-03-21'), 'test');
    const start = unwrapAtBuild(parseWallTime('14:00'), 'test');
    const out = serializeCalendar(
      {
        name: 'x',
        events: [
          {
            uid: 'series@example.org',
            summary: 'March meeting: Celtic tunes',
            timing: { kind: 'timed', date, start },
            replacesInstance: { date, start },
          },
        ],
      },
      new Date(0),
    );
    expect(out).toContain('UID:series@example.org');
    expect(out).toContain('RECURRENCE-ID;TZID=America/New_York:20270321T140000');
  });
});
