/**
 * Content collections: the Markdown files members write, by hand or through
 * Decap CMS at /admin/.
 *
 * Frontmatter is parsed into domain types here, at the input boundary, so
 * pages never handle raw strings or JavaScript `Date` instants:
 *
 * - Dates become `CalendarDate`. YAML `2026-04-19` and the CMS's ISO
 *   timestamp both mean "this calendar day", which `fromUtcMidnight` reads
 *   from the UTC fields. (Formatting the raw `Date` in Eastern time showed
 *   the previous day; that was a real bug on every event page.)
 * - Times are optional 24-hour `HH:MM` strings, parsed into `WallTime`.
 * - Cross-field rules (an end after its start) are checked here so a typo
 *   fails the build with a message naming the file.
 */
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { compareDates, compareWallTimes, fromUtcMidnight, parseWallTime } from './lib/calendar';

const calendarDay = z.coerce.date().transform((value, ctx) => {
  const parsed = fromUtcMidnight(value);
  if (parsed.ok) return parsed.value;
  ctx.addIssue({ code: 'custom', message: `Not a usable date: ${JSON.stringify(parsed.error)}` });
  return z.NEVER;
});

const wallTime = z.string().transform((value, ctx) => {
  const parsed = parseWallTime(value);
  if (parsed.ok) return parsed.value;
  ctx.addIssue({ code: 'custom', message: `Times are 24-hour HH:MM, such as 14:00; got "${value}"` });
  return z.NEVER;
});

const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string().min(1),
    date: calendarDay,
    description: z.string().min(1),
    author: z.string().min(1).optional(),
  }),
});

const events = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/events' }),
  schema: z
    .object({
      title: z.string().min(1),
      date: calendarDay,
      endDate: calendarDay.optional(),
      startTime: wallTime.optional(),
      endTime: wallTime.optional(),
      location: z.string().min(1).optional(),
      description: z.string().min(1),
    })
    .superRefine((event, ctx) => {
      if (event.endDate !== undefined && compareDates(event.endDate, event.date) < 0) {
        ctx.addIssue({ code: 'custom', path: ['endDate'], message: 'endDate is before date' });
      }
      if (event.endTime !== undefined && event.startTime === undefined) {
        ctx.addIssue({ code: 'custom', path: ['endTime'], message: 'endTime needs a startTime' });
      }
      if (
        event.endTime !== undefined &&
        event.startTime !== undefined &&
        compareWallTimes(event.endTime, event.startTime) <= 0
      ) {
        ctx.addIssue({ code: 'custom', path: ['endTime'], message: 'endTime is not after startTime' });
      }
      if (event.endDate !== undefined && event.startTime !== undefined) {
        ctx.addIssue({
          code: 'custom',
          path: ['startTime'],
          message: 'Multi-day events are listed as all-day; leave startTime and endTime empty',
        });
      }
    }),
});

export const collections = { blog, events };
