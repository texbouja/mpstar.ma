import { describe, expect, it } from 'vitest';

import { expandRule, ruleEndsOn, shiftDays, truncateRuleBefore } from '@cio/core/services/timetable/recurrence';

// A timetable is recurrent by nature (§ 5.1). What this file pins is the reason
// the expansion never asks the system for an offset: Morocco returns to GMT on
// 20 September 2026 (décret n° 2.26.530) and the ICU bundled in our runtime does
// not know it. A « lundi 8 h » must stay 8 h across that date — and across the
// next décret nobody has written yet.

const MONDAY = '2026-09-07';

describe('expanding a weekly rule', () => {
  it('produces one occurrence per week, on the day the rule names', () => {
    const occurrences = expandRule(
      { rrule: 'FREQ=WEEKLY;BYDAY=MO', startsOn: MONDAY, startsAtLocal: '08:00' },
      MONDAY,
      '2026-09-28'
    );

    expect(occurrences.map((occurrence) => occurrence.date)).toEqual([
      '2026-09-07',
      '2026-09-14',
      '2026-09-21',
      '2026-09-28'
    ]);
  });

  it('honours a fortnightly interval', () => {
    const occurrences = expandRule(
      { rrule: 'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO', startsOn: MONDAY, startsAtLocal: '08:00' },
      MONDAY,
      '2026-10-05'
    );

    expect(occurrences.map((occurrence) => occurrence.date)).toEqual(['2026-09-07', '2026-09-21', '2026-10-05']);
  });

  it('produces two days a week when the rule names two', () => {
    const occurrences = expandRule(
      { rrule: 'FREQ=WEEKLY;BYDAY=MO,WE', startsOn: MONDAY, startsAtLocal: '08:00' },
      MONDAY,
      '2026-09-16'
    );

    expect(occurrences.map((occurrence) => occurrence.date)).toEqual([
      '2026-09-07',
      '2026-09-09',
      '2026-09-14',
      '2026-09-16'
    ]);
  });

  it('stops on UNTIL, inclusive of the day named', () => {
    const occurrences = expandRule(
      { rrule: 'FREQ=WEEKLY;BYDAY=MO;UNTIL=20260921', startsOn: MONDAY, startsAtLocal: '08:00' },
      MONDAY,
      '2026-12-31'
    );

    expect(occurrences.at(-1)?.date).toBe('2026-09-21');
  });

  it('stops on COUNT', () => {
    const occurrences = expandRule(
      { rrule: 'FREQ=WEEKLY;BYDAY=MO;COUNT=2', startsOn: MONDAY, startsAtLocal: '08:00' },
      MONDAY,
      '2026-12-31'
    );

    expect(occurrences).toHaveLength(2);
  });

  it('skips the days listed as exceptions, and only those', () => {
    const occurrences = expandRule(
      { rrule: 'FREQ=WEEKLY;BYDAY=MO', startsOn: MONDAY, startsAtLocal: '08:00', exdates: ['2026-09-14'] },
      MONDAY,
      '2026-09-21'
    );

    expect(occurrences.map((occurrence) => occurrence.date)).toEqual(['2026-09-07', '2026-09-21']);
  });

  it('answers nothing on an unreadable rule, rather than throwing', () => {
    expect(
      expandRule({ rrule: 'FREQ=;;BYDAY', startsOn: MONDAY, startsAtLocal: '08:00' }, MONDAY, '2026-09-21')
    ).toEqual([]);
  });
});

// The reason the whole module works on wall-clock days: the 20 September 2026
// change of regime must be invisible to the expansion.
describe('crossing the return to GMT of 20 September 2026', () => {
  it('keeps producing Mondays across the change, without shifting a day', () => {
    const occurrences = expandRule(
      { rrule: 'FREQ=WEEKLY;BYDAY=MO', startsOn: '2026-09-14', startsAtLocal: '08:00' },
      '2026-09-14',
      '2026-10-05'
    );

    expect(occurrences.map((occurrence) => occurrence.date)).toEqual([
      '2026-09-14',
      '2026-09-21',
      '2026-09-28',
      '2026-10-05'
    ]);
  });

  it('gives the same answer whatever the process timezone claims to be', () => {
    const original = process.env.TZ;
    const read = () =>
      expandRule(
        { rrule: 'FREQ=WEEKLY;BYDAY=MO', startsOn: '2026-09-14', startsAtLocal: '08:00' },
        '2026-09-14',
        '2026-10-05'
      ).map((occurrence) => occurrence.date);

    try {
      process.env.TZ = 'Africa/Casablanca';
      const inCasablanca = read();
      process.env.TZ = 'Pacific/Kiritimati';
      const inKiritimati = read();

      expect(inKiritimati).toEqual(inCasablanca);
    } finally {
      process.env.TZ = original;
    }
  });
});

describe('the two exceptions of the norm', () => {
  it('truncates a rule the day before the occurrence given', () => {
    expect(truncateRuleBefore('FREQ=WEEKLY;BYDAY=MO', '2026-09-21')).toBe('FREQ=WEEKLY;BYDAY=MO;UNTIL=20260920');
  });

  it('replaces an existing UNTIL rather than adding a second', () => {
    const truncated = truncateRuleBefore('FREQ=WEEKLY;BYDAY=MO;UNTIL=20261231', '2026-09-21');

    expect(truncated).toBe('FREQ=WEEKLY;BYDAY=MO;UNTIL=20260920');
    expect(truncated.match(/UNTIL/g)).toHaveLength(1);
  });

  it('reads back the day a rule stops on, and null when it never does', () => {
    expect(ruleEndsOn('FREQ=WEEKLY;BYDAY=MO;UNTIL=20260630')).toBe('2026-06-30');
    expect(ruleEndsOn('FREQ=WEEKLY;BYDAY=MO')).toBeNull();
  });

  it('shifts a wall-clock day without ever building an instant', () => {
    expect(shiftDays('2026-09-21', -1)).toBe('2026-09-20');
    expect(shiftDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});
