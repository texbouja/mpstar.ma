import type { SeanceItem } from './types';

/**
 * Pure shaping for the weekly grid. No API calls, no stores — a week is a
 * Monday, six days and a handful of hours, and all of it is derived from the
 * séances themselves.
 */

/** Prépa weeks run Monday to Saturday; nothing is taught on Sunday, and an empty column would only take room. */
export const DAYS_IN_WEEK = 6;

/** The grid opens at 8 and closes at 19 — the widest a class day gets, and it fits on one printed page. */
export const FIRST_HOUR = 8;
export const LAST_HOUR = 19;

/** The Monday of the week an instant falls in, at midnight local time. */
export function mondayOf(instant: Date): Date {
  const monday = new Date(instant);
  const daysSinceMonday = (monday.getDay() + 6) % 7;

  monday.setDate(monday.getDate() - daysSinceMonday);
  monday.setHours(0, 0, 0, 0);

  return monday;
}

/** The six days of the week starting at this Monday. */
export function weekDays(monday: Date): Date[] {
  return Array.from({ length: DAYS_IN_WEEK }, (_unused, index) => {
    const day = new Date(monday);
    day.setDate(monday.getDate() + index);

    return day;
  });
}

/** The hour rows of the grid, 8 through 19. */
export function hourSlots(): number[] {
  return Array.from({ length: LAST_HOUR - FIRST_HOUR + 1 }, (_unused, index) => FIRST_HOUR + index);
}

export function addWeeks(monday: Date, weeks: number): Date {
  const moved = new Date(monday);
  moved.setDate(monday.getDate() + weeks * 7);

  return moved;
}

/** The half-open window `[monday, next monday)` the API is asked for. */
export function weekWindow(monday: Date): { from: string; to: string } {
  return { from: monday.toISOString(), to: addWeeks(monday, 1).toISOString() };
}

/**
 * The séances of one day and one hour row.
 *
 * A séance belongs to the row it **starts** in: a two-hour class shows once, at
 * 10, saying « 10:00 – 12:00 ». Spanning rows would draw the duration, and cost
 * a layout nobody can print reliably; the block says it in words instead.
 */
export function seancesAt(seances: SeanceItem[], day: Date, hour: number): SeanceItem[] {
  return seances.filter((seance) => {
    const startsAt = new Date(seance.startsAt);

    return (
      startsAt.getFullYear() === day.getFullYear() &&
      startsAt.getMonth() === day.getMonth() &&
      startsAt.getDate() === day.getDate() &&
      startsAt.getHours() === hour
    );
  });
}

/** Séances of a day that fall outside the grid's hours — said out loud rather than dropped. */
export function seancesOutsideGrid(seances: SeanceItem[], days: Date[]): SeanceItem[] {
  const dayKeys = new Set(days.map((day) => day.toDateString()));

  return seances.filter((seance) => {
    const startsAt = new Date(seance.startsAt);
    if (!dayKeys.has(startsAt.toDateString())) return true;

    return startsAt.getHours() < FIRST_HOUR || startsAt.getHours() > LAST_HOUR;
  });
}

/** « 10:00 – 12:00 », the way a timetable is read. */
export function formatTimeRange(startsAt: string, endsAt: string): string {
  const options: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' };

  return `${new Date(startsAt).toLocaleTimeString('fr-FR', options)} – ${new Date(endsAt).toLocaleTimeString('fr-FR', options)}`;
}

/** The value a `datetime-local` input holds, from an ISO instant. */
export function toLocalInputValue(instant: string): string {
  const date = new Date(instant);
  const pad = (value: number) => String(value).padStart(2, '0');

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** The ISO instant a `datetime-local` value stands for, in the reader's own timezone. */
export function fromLocalInputValue(value: string): string {
  return new Date(value).toISOString();
}
