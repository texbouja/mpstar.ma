import { describe, expect, it } from 'vitest';

import { addWeeks, formatTimeRange, mondayOf, seancesAt, seancesOutsideGrid, weekDays } from './timetable-utils';
import type { SeanceItem } from './types';

/**
 * The grid is derived, never stored: a week is a Monday and six days. These
 * tests pin the two edges that bite — the Sunday that must fall back to the
 * week before, and a séance outside the grid's hours, which is said out loud
 * rather than dropped.
 */

function buildSeance(startsAt: string, endsAt: string): SeanceItem {
  return {
    id: startsAt,
    cohortId: 'mpsi-1',
    cohortName: 'MPSI 1',
    subjectId: 'maths',
    subjectName: 'Mathématiques',
    subjectShortName: 'Maths',
    teacherProfileId: null,
    teacherName: null,
    room: null,
    startsAt,
    endsAt
  } as SeanceItem;
}

describe('mondayOf', () => {
  it('holds a Monday still', () => {
    expect(mondayOf(new Date('2026-09-07T15:00:00')).getDate()).toBe(7);
  });

  it('sends a Sunday back to the Monday of the week it closes', () => {
    expect(mondayOf(new Date('2026-09-13T15:00:00')).getDate()).toBe(7);
  });

  it('opens the day at midnight, so a window never loses the first hour', () => {
    const monday = mondayOf(new Date('2026-09-09T15:00:00'));

    expect(monday.getHours()).toBe(0);
    expect(monday.getMinutes()).toBe(0);
  });
});

describe('the six days of a prépa week', () => {
  it('runs Monday to Saturday, and stops there', () => {
    const days = weekDays(mondayOf(new Date('2026-09-07T08:00:00')));

    expect(days).toHaveLength(6);
    expect(days[0].getDate()).toBe(7);
    expect(days[5].getDate()).toBe(12);
  });

  it('moves by whole weeks', () => {
    expect(addWeeks(new Date('2026-09-07T00:00:00'), 3).getDate()).toBe(28);
  });
});

describe('placing a séance in the grid', () => {
  const monday = mondayOf(new Date('2026-09-07T08:00:00'));
  const days = weekDays(monday);
  const maths = buildSeance('2026-09-07T10:00:00', '2026-09-07T12:00:00');

  it('shows a two-hour class once, in the row it starts in', () => {
    expect(seancesAt([maths], days[0], 10)).toHaveLength(1);
    expect(seancesAt([maths], days[0], 11)).toHaveLength(0);
  });

  it('does not leak a séance into the next day', () => {
    expect(seancesAt([maths], days[1], 10)).toHaveLength(0);
  });

  it('names the hours the way a timetable is read', () => {
    expect(formatTimeRange(maths.startsAt, maths.endsAt)).toBe('10:00 – 12:00');
  });
});

describe('what the grid cannot show', () => {
  const monday = mondayOf(new Date('2026-09-07T08:00:00'));
  const days = weekDays(monday);

  it('reports a séance starting before the grid opens', () => {
    const early = buildSeance('2026-09-07T07:00:00', '2026-09-07T08:00:00');

    expect(seancesOutsideGrid([early], days)).toHaveLength(1);
  });

  it('reports a Sunday séance, which no column carries', () => {
    const sunday = buildSeance('2026-09-13T10:00:00', '2026-09-13T12:00:00');

    expect(seancesOutsideGrid([sunday], days)).toHaveLength(1);
  });

  it('says nothing about an ordinary séance', () => {
    const ordinary = buildSeance('2026-09-08T10:00:00', '2026-09-08T12:00:00');

    expect(seancesOutsideGrid([ordinary], days)).toEqual([]);
  });
});
