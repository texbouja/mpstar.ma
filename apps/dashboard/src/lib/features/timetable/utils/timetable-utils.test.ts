import { describe, expect, it } from 'vitest';

import { addDays, draftToRrule, mondayOf, rruleByDay, rruleInterval, rruleUntil, toLocalDate } from './timetable-utils';
import type { SeanceRuleDraft } from './types';

/**
 * The screen speaks in wall-clock text, exactly like the server. These tests pin
 * the two places a date could silently shift — reading a Date back into a day,
 * and the Sunday that must fall back to the week it closes — and the round trip
 * of a rule through the form.
 */

function buildDraft(overrides: Partial<SeanceRuleDraft> = {}): SeanceRuleDraft {
  return {
    cohortId: 'c',
    subjectId: 's',
    teacherProfileIds: [],
    room: '',
    startsOn: '2026-09-07',
    startsAtLocal: '08:00',
    endsAtLocal: '10:00',
    byDay: ['MO'],
    interval: 1,
    until: '',
    ...overrides
  };
}

describe('reading a day without shifting it', () => {
  it('keeps the local day, where toISOString would move it', () => {
    const lateEvening = new Date(2026, 8, 7, 23, 30);

    expect(toLocalDate(lateEvening)).toBe('2026-09-07');
  });

  it('sends a Sunday back to the Monday of the week it closes', () => {
    expect(mondayOf(new Date(2026, 8, 13, 15, 0))).toBe('2026-09-07');
  });

  it('holds a Monday still', () => {
    expect(mondayOf(new Date(2026, 8, 7, 15, 0))).toBe('2026-09-07');
  });

  it('crosses a month and a year without arithmetic on instants', () => {
    expect(addDays('2026-09-30', 1)).toBe('2026-10-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-09-21', -1)).toBe('2026-09-20');
  });
});

describe('the rule a form stands for', () => {
  it('writes the simplest weekly slot', () => {
    expect(draftToRrule(buildDraft())).toBe('FREQ=WEEKLY;BYDAY=MO');
  });

  it('writes a fortnightly slot on two days, with an end', () => {
    const rrule = draftToRrule(buildDraft({ byDay: ['MO', 'TH'], interval: 2, until: '2026-06-30' }));

    expect(rrule).toBe('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH;UNTIL=20260630');
  });

  it('reads back what it wrote', () => {
    const rrule = draftToRrule(buildDraft({ byDay: ['TU', 'FR'], interval: 2, until: '2027-01-15' }));

    expect(rruleByDay(rrule)).toEqual(['TU', 'FR']);
    expect(rruleInterval(rrule)).toBe(2);
    expect(rruleUntil(rrule)).toBe('2027-01-15');
  });

  it('says « no end » as an empty string, never as a date it invented', () => {
    expect(rruleUntil('FREQ=WEEKLY;BYDAY=MO')).toBe('');
    expect(rruleInterval('FREQ=WEEKLY;BYDAY=MO')).toBe(1);
  });
});
