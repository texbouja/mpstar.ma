import { describe, expect, it } from 'vitest';

import { dirtyReportRows, numericFieldText, rowsInCohort, toReportPayload } from './assessment-utils';
import type { ReportGridRow } from './types';

/**
 * These tests stand for one production bug: a mark field seeded with `''` and
 * bound to `<input type="number">` comes back a **number**, and the `.trim()`
 * the grid used to call on it threw at the first keystroke. Svelte swallowed
 * the throw into the reactive graph — the screen simply stopped saving.
 */

function buildRow(overrides: Partial<ReportGridRow> = {}): ReportGridRow {
  return { profileId: 'p1', studentName: 'Amina', valueText: '', comment: '', ...overrides };
}

describe('numericFieldText', () => {
  it('reads a number input back as text', () => {
    expect(numericFieldText(12.5)).toBe('12.5');
    expect(numericFieldText(0)).toBe('0');
  });

  it('reads an emptied field as an empty string', () => {
    expect(numericFieldText(null)).toBe('');
    expect(numericFieldText(undefined)).toBe('');
    expect(numericFieldText('  ')).toBe('');
  });
});

describe('toReportPayload', () => {
  it('accepts a mark the input handed back as a number', () => {
    const { results, invalidRows } = toReportPayload([buildRow({ valueText: 14 })], 20);

    expect(invalidRows).toEqual([]);
    expect(results).toEqual([{ profileId: 'p1', value: 14, comment: null }]);
  });

  it('reads a cleared field as an absence, never as a zero', () => {
    const { results } = toReportPayload([buildRow({ valueText: null })], 20);

    expect(results[0].value).toBeNull();
  });

  it('still refuses a mark above the paper total', () => {
    const { results, invalidRows } = toReportPayload([buildRow({ valueText: 21 })], 20);

    expect(results).toEqual([]);
    expect(invalidRows).toEqual(['Amina']);
  });
});

describe('dirtyReportRows', () => {
  it('does not flag a saved "14" retyped as the number 14', () => {
    const saved = [buildRow({ valueText: '14' })];
    const current = [buildRow({ valueText: 14 })];

    expect(dirtyReportRows(current, saved)).toEqual([]);
  });

  it('flags a mark that actually changed', () => {
    const saved = [buildRow({ valueText: '14' })];
    const current = [buildRow({ valueText: 15 })];

    expect(dirtyReportRows(current, saved)).toHaveLength(1);
  });
});

describe('rowsInCohort', () => {
  const amina = buildRow({ profileId: 'amina', studentName: 'Amina' });
  const zoe = buildRow({ profileId: 'zoe', studentName: 'Zoé' });
  const guest = buildRow({ profileId: 'guest', studentName: 'Invité' });
  const rows = [amina, zoe, guest];
  const membership = new Map([
    ['amina', ['mpsi-1']],
    ['zoe', ['mpsi-1', 'mpsi-2']]
  ]);

  it('keeps the whole grid when no class is picked', () => {
    expect(rowsInCohort(rows, membership, null)).toHaveLength(3);
  });

  it('shows a student sitting in two targeted classes under each of them', () => {
    expect(rowsInCohort(rows, membership, 'mpsi-1').map((row) => row.profileId)).toEqual(['amina', 'zoe']);
    expect(rowsInCohort(rows, membership, 'mpsi-2').map((row) => row.profileId)).toEqual(['zoe']);
  });

  it('leaves a student of no targeted class out of every filter, never out of the grid', () => {
    expect(rowsInCohort(rows, membership, 'mpsi-1')).not.toContain(guest);
    expect(rowsInCohort(rows, membership, null)).toContain(guest);
  });
});
