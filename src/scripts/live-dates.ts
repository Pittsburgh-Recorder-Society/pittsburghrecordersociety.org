/**
 * Keeps date-dependent parts of a static page correct after it was built.
 *
 * Pages are rendered at build time (and CI rebuilds daily), so the HTML is
 * already right on the day it was built and readable without JavaScript.
 * This script re-derives the same facts from the reader's clock, *as seen in
 * Pittsburgh*, using the same tested calendar code the build used, and
 * patches the page through data attributes:
 *
 *   [data-next-meeting-date]     text: "Sunday, January 17, 2027"
 *   [data-next-meeting-soon]     text: "Tomorrow" etc.; hidden when far off
 *   [data-meeting-day=ISO]       gets data-state = past | next | later
 *   [data-hide-if-next-meeting=ISO]  hidden when ISO is the next meeting
 *   [data-last-day=ISO]          once that day has passed: moved to the
 *                                page's past list if it has one, else hidden
 *   [data-event-list=upcoming|past]  the lists items move between
 *   [data-empty-for=upcoming|past]   shown when that list ends up empty
 *   [data-hide-when-empty]       wraps a list; hidden when the list is empty
 *
 * If the clock can't be read the build-time HTML is left untouched.
 */
import {
  type CalendarDate,
  compareDates,
  formatDate,
  nextOccurrence,
  parseIsoDate,
  sameDate,
  soonPhrase,
  todayIn,
} from '../lib/calendar';
import { TIME_ZONE, sundayMeetings } from '../data/society';

type ListKind = 'upcoming' | 'past';

function dateAttribute(el: HTMLElement, name: string): CalendarDate | undefined {
  const raw = el.getAttribute(name);
  if (raw === null) return undefined;
  const parsed = parseIsoDate(raw);
  return parsed.ok ? parsed.value : undefined;
}

function updateNextMeeting(today: CalendarDate): void {
  const next = nextOccurrence(sundayMeetings.rule, today);
  for (const el of document.querySelectorAll<HTMLElement>('[data-next-meeting-date]')) {
    el.textContent = formatDate(next, 'full');
  }
  const soon = soonPhrase(today, next);
  for (const el of document.querySelectorAll<HTMLElement>('[data-next-meeting-soon]')) {
    el.textContent = soon ?? '';
    el.hidden = soon === undefined;
  }
  for (const el of document.querySelectorAll<HTMLElement>('[data-hide-if-next-meeting]')) {
    const day = dateAttribute(el, 'data-hide-if-next-meeting');
    if (day !== undefined && sameDate(day, next)) el.hidden = true;
  }
  for (const el of document.querySelectorAll<HTMLElement>('[data-meeting-day]')) {
    const day = dateAttribute(el, 'data-meeting-day');
    if (day === undefined) continue;
    el.dataset['state'] = sameDate(day, next) ? 'next' : compareDates(day, today) < 0 ? 'past' : 'later';
  }
}

function moveEvents(today: CalendarDate): void {
  const lists = new Map<ListKind, HTMLElement>();
  for (const list of document.querySelectorAll<HTMLElement>('[data-event-list]')) {
    const kind = list.dataset['eventList'];
    if (kind === 'upcoming' || kind === 'past') lists.set(kind, list);
  }
  const past = lists.get('past');

  for (const item of document.querySelectorAll<HTMLElement>('[data-last-day]')) {
    const last = dateAttribute(item, 'data-last-day');
    if (last === undefined || compareDates(last, today) >= 0) continue;
    // Time only moves forward, so items only ever leave the upcoming list.
    const inList = item.closest<HTMLElement>('[data-event-list]');
    if (past === undefined || inList === null) {
      item.hidden = true;
    } else if (inList !== past) {
      past.prepend(item); // Past events read newest first.
    }
  }

  for (const [kind, list] of lists) {
    const items = [...list.querySelectorAll<HTMLElement>('[data-last-day]')];
    const empty = items.every((el) => el.hidden);
    for (const note of document.querySelectorAll<HTMLElement>(`[data-empty-for="${kind}"]`)) note.hidden = !empty;
    const section = list.closest<HTMLElement>('[data-hide-when-empty]');
    if (section !== null) section.hidden = empty;
  }
}

const today = todayIn(TIME_ZONE, new Date());
if (today.ok) {
  updateNextMeeting(today.value);
  moveEvents(today.value);
}
