import rrule from 'rrule';
import type { ByWeekday, WeekdayStr } from 'rrule';

/**
 * `rrule` ships an ESM build but declares no `exports` map, so Node's loader
 * takes its CommonJS `main` — and named imports off it fail at **runtime**,
 * where `tsc` sees nothing wrong. The default import is the module object, and
 * the names come off it.
 *
 * Found the hard way: the API booted straight into
 * « SyntaxError: Named export 'RRule' not found » in production.
 */
const { RRule, Weekday } = rrule;

/**
 * Expansion of a timetable rule into concrete occurrences.
 *
 * Pure computation over plain data — no database, no session, no clock beyond
 * what the caller passes in. The service that materialises `seance` rows calls
 * this, and so can a preview route.
 *
 * **The rule generates, it does not govern** (prd/scolarite/classes-seances-assiduite.md
 * § 5.1). What exists afterwards is rows: each occurrence is moved, cancelled or
 * re-roomed on its own line, and the exceptions of the norm — `EXDATE` for one
 * occurrence, `UNTIL` for the tail — are carried by the rule.
 */

/** A wall-clock day, `YYYY-MM-DD`, in the school's own timezone. */
export type LocalDate = string;
/** A wall-clock time, `HH:MM`, in the school's own timezone. */
export type LocalTime = string;

export interface RecurrenceInput {
  /** RFC 5545 RRULE body, without the `DTSTART` prefix — e.g. `FREQ=WEEKLY;BYDAY=MO`. */
  rrule: string;
  /** The day the rule starts producing. */
  startsOn: LocalDate;
  /** Wall-clock start, kept as text: a séance is « lundi 8 h », never an instant. */
  startsAtLocal: LocalTime;
  /** Days the rule skips — a holiday, a cancelled week, an occurrence deleted by hand. */
  exdates?: LocalDate[];
}

export interface Occurrence {
  /** The day this occurrence falls on, in the school's timezone. */
  date: LocalDate;
}

/**
 * Every occurrence of the rule inside `[from, to]`, as wall-clock days.
 *
 * **No timezone is consulted, and that is the point.** The library computes in
 * UTC, so the local components are *disguised* as UTC ones before it runs and
 * read back with `getUTC*` afterwards — the trick used in `texbouja/azprose`
 * (`src/calendar/recurrence.ts`). A « lundi 8 h » therefore stays 8 h across any
 * change of offset, which matters here and now: Morocco returns to GMT on
 * 20 September 2026 (décret n° 2.26.530) and the ICU bundled in our runtime
 * still does not know it. Asking the system for an offset would produce a month
 * of timetable an hour off, discovered on the morning itself.
 *
 * An unreadable rule yields nothing rather than throwing, and nothing rather
 * than a default: a malformed string must not take a screen down, and must not
 * quietly become « every week » either.
 */
export function expandRule(rule: RecurrenceInput, from: LocalDate, to: LocalDate): Occurrence[] {
  try {
    const parts = parseRruleParts(rule.rrule);

    // No default frequency. A rule whose FREQ is missing or unreadable is not
    // « every week » — silently choosing that would fill a timetable with
    // séances nobody asked for, which is worse than an empty screen.
    const freq = FREQ_BY_NAME[(parts.FREQ ?? '').toUpperCase()];
    if (freq === undefined) return [];

    const interval = parts.INTERVAL ? Number.parseInt(parts.INTERVAL, 10) : 1;
    const byweekday = parseByDay(parts.BYDAY);
    const count = parts.COUNT ? Number.parseInt(parts.COUNT, 10) : undefined;
    const until = parts.UNTIL ? parseUntil(parts.UNTIL) : undefined;

    const engine = new RRule({
      freq,
      interval,
      dtstart: disguise(rule.startsOn),
      ...(byweekday.length > 0 ? { byweekday } : {}),
      ...(count !== undefined ? { count } : {}),
      ...(until !== undefined ? { until: disguise(until) } : {})
    });

    const excluded = new Set(rule.exdates ?? []);

    return engine
      .between(disguise(from), disguise(to), true)
      .map((date) => ({ date: undisguise(date) }))
      .filter((occurrence) => !excluded.has(occurrence.date));
  } catch {
    return [];
  }
}

/**
 * The last day a rule produces, or `null` when it never stops.
 *
 * Read from `UNTIL` alone: a `COUNT` rule has an end too, but finding it means
 * expanding, and the caller who needs that already has `expandRule`.
 */
export function ruleEndsOn(rrule: string): LocalDate | null {
  const parts = parseRruleParts(rrule);

  return parts.UNTIL ? parseUntil(parts.UNTIL) : null;
}

/**
 * Sets `UNTIL` on a rule to the day before `date` — « celle-ci et les
 * suivantes », the second exception of the norm.
 *
 * Any existing `UNTIL` is replaced: two of them in one rule is not a stricter
 * rule, it is an ambiguous one.
 */
export function truncateRuleBefore(rrule: string, date: LocalDate): string {
  const dayBefore = shiftDays(date, -1);
  const kept = rrule
    .split(';')
    .filter((part) => part && !part.toUpperCase().startsWith('UNTIL='))
    .join(';');

  return `${kept};UNTIL=${dayBefore.replaceAll('-', '')}`;
}

/** Adds `days` to a wall-clock day, without ever building an instant. */
export function shiftDays(date: LocalDate, days: number): LocalDate {
  const shifted = new Date(disguise(date).getTime() + days * 86_400_000);

  return undisguise(shifted);
}

// ── The disguise ──────────────────────────────────────────────────
//
// `rrule` treats every Date as UTC. Encoding the wall-clock components into a
// UTC Date makes its arithmetic keep the day and the hour whatever the local
// offset does; reading them back with `getUTC*` reverses the encoding.

function disguise(date: LocalDate): Date {
  const [year, month, day] = date.split('-').map((part) => Number.parseInt(part, 10));

  return new Date(Date.UTC(year, month - 1, day));
}

function undisguise(date: Date): LocalDate {
  const pad = (value: number) => String(value).padStart(2, '0');

  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

// ── Reading an RRULE ──────────────────────────────────────────────

const FREQ_BY_NAME: Record<string, number> = {
  DAILY: RRule.DAILY,
  WEEKLY: RRule.WEEKLY,
  MONTHLY: RRule.MONTHLY,
  YEARLY: RRule.YEARLY
};

function parseRruleParts(rrule: string): Record<string, string> {
  return Object.fromEntries(
    rrule
      .split(';')
      .filter(Boolean)
      .map((part) => {
        const [key, ...value] = part.split('=');

        return [key.toUpperCase(), value.join('=')];
      })
  );
}

/** `MO,WE` and the ordinal forms `2WE`, `-1FR` the norm allows. */
function parseByDay(byDay: string | undefined): ByWeekday[] {
  if (!byDay) return [];

  return byDay
    .split(',')
    .filter(Boolean)
    .map((token): ByWeekday => {
      const matched = token.match(/^(-?\d+)?([A-Z]{2})$/);
      if (!matched) return token as WeekdayStr;

      const weekday = Weekday.fromStr(matched[2] as WeekdayStr);

      return matched[1] ? weekday.nth(Number.parseInt(matched[1], 10)) : weekday;
    });
}

/** `20260630` or `20260630T235959Z` — only the day is kept, since a rule ends on a day. */
function parseUntil(until: string): LocalDate {
  return `${until.slice(0, 4)}-${until.slice(4, 6)}-${until.slice(6, 8)}`;
}
