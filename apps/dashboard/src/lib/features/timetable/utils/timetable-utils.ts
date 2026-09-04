import type { SeanceRuleDraft } from './types';

/**
 * Pure shaping for the timetable. The calendar draws; this decides what a week
 * is and what a rule says.
 *
 * **Nothing here builds an instant.** Days and hours are text, so no offset is
 * ever resolved — the same reason the server stores wall clock (§ 5.2).
 */

/** Prépa weeks run Monday to Saturday; nothing is taught on Sunday. */
export const WEEK_DAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

/** The Monday of the week a day falls in, as `YYYY-MM-DD`. */
export function mondayOf(day: Date): string {
  const monday = new Date(day);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));

  return toLocalDate(monday);
}

/** `YYYY-MM-DD` from a Date, read in the browser's own clock — never `toISOString`, which shifts. */
export function toLocalDate(day: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');

  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
}

/** `YYYY-MM-DDTHH:MM` from a Date, in the browser's own clock. */
export function toLocalDateTime(moment: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');

  return `${toLocalDate(moment)}T${pad(moment.getHours())}:${pad(moment.getMinutes())}`;
}

export function addDays(day: string, days: number): string {
  const [year, month, date] = day.split('-').map((part) => Number.parseInt(part, 10));
  const shifted = new Date(year, month - 1, date + days);

  return toLocalDate(shifted);
}

/** The half-open window `[from, to)` the API is asked for. */
export function windowAround(day: string, daysBefore = 7, daysAfter = 21): { from: string; to: string } {
  return { from: addDays(day, -daysBefore), to: addDays(day, daysAfter) };
}

/**
 * The RRULE a draft stands for.
 *
 * Weekly only, which is what a timetable is: a fortnightly slot is `INTERVAL=2`,
 * and an A/B alternation is two rules a week apart — the norm already says it,
 * so the product does not need a word for it.
 */
export function draftToRrule(draft: SeanceRuleDraft): string {
  const parts = ['FREQ=WEEKLY'];
  if (draft.interval > 1) parts.push(`INTERVAL=${draft.interval}`);
  if (draft.byDay.length > 0) parts.push(`BYDAY=${draft.byDay.join(',')}`);
  if (draft.until) parts.push(`UNTIL=${draft.until.replaceAll('-', '')}`);

  return parts.join(';');
}

/** Reads a rule back into the days it names — what the form shows when reopening one. */
export function rruleByDay(rrule: string): string[] {
  const matched = rrule.match(/(?:^|;)BYDAY=([^;]+)/i);

  return matched ? matched[1].split(',') : [];
}

export function rruleInterval(rrule: string): number {
  const matched = rrule.match(/(?:^|;)INTERVAL=(\d+)/i);

  return matched ? Number.parseInt(matched[1], 10) : 1;
}

export function rruleUntil(rrule: string): string {
  const matched = rrule.match(/(?:^|;)UNTIL=(\d{8})/i);
  if (!matched) return '';

  const value = matched[1];

  return `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`;
}

/** « lun. » — the label of a weekday code, for the form and the rule list. */
export function weekDayLabel(code: string): string {
  const index = WEEK_DAYS.indexOf(code);
  if (index === -1) return code;

  // 2026-09-07 is a Monday; adding the index lands on the day wanted.
  return new Date(2026, 8, 7 + index).toLocaleDateString('fr-FR', { weekday: 'short' });
}
