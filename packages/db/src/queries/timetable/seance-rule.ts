import type { TNewSeanceRule, TSeanceRule } from '@db/types';
import { and, asc, eq } from 'drizzle-orm';

import * as schema from '@db/schema';
import { db } from '@db/drizzle';

/**
 * Query layer for the recurring slots. The rule is data — a frequency, hours,
 * days to skip; the expansion lives in `@cio/core/services/timetable/recurrence`
 * and the materialisation in the API service.
 */

/** One rule with what a screen shows of it. */
export interface SeanceRuleRow extends TSeanceRule {
  cohortName: string;
  subjectName: string;
  teacherName: string | null;
  /** `null` quand la règle vise la classe entière. */
  groupName: string | null;
}

const ruleSelection = {
  rule: schema.seanceRule,
  cohortName: schema.cohort.name,
  subjectName: schema.subject.name,
  teacherName: schema.profile.fullname,
  groupName: schema.classGroup.name
};

function toRow(row: {
  rule: TSeanceRule;
  cohortName: string;
  subjectName: string;
  teacherName: string | null;
  groupName: string | null;
}) {
  return {
    ...row.rule,
    cohortName: row.cohortName,
    subjectName: row.subjectName,
    teacherName: row.teacherName,
    groupName: row.groupName
  };
}

export async function listSeanceRules(organizationId: string, cohortId?: string): Promise<SeanceRuleRow[]> {
  try {
    const filters = [eq(schema.seanceRule.organizationId, organizationId)];
    if (cohortId) filters.push(eq(schema.seanceRule.cohortId, cohortId));

    const rows = await db
      .select(ruleSelection)
      .from(schema.seanceRule)
      .innerJoin(schema.cohort, eq(schema.cohort.id, schema.seanceRule.cohortId))
      .innerJoin(schema.subject, eq(schema.subject.id, schema.seanceRule.subjectId))
      .leftJoin(schema.profile, eq(schema.profile.id, schema.seanceRule.teacherProfileId))
      .leftJoin(schema.classGroup, eq(schema.classGroup.id, schema.seanceRule.groupId))
      .where(and(...filters))
      .orderBy(asc(schema.seanceRule.startsAtLocal));

    return rows.map(toRow);
  } catch (error) {
    console.error('listSeanceRules error:', error);
    throw new Error('Failed to list the recurring slots');
  }
}

export async function createSeanceRule(data: TNewSeanceRule): Promise<TSeanceRule | null> {
  try {
    const [row] = await db.insert(schema.seanceRule).values(data).returning();

    return row ?? null;
  } catch (error) {
    console.error('createSeanceRule error:', error);
    throw new Error('Failed to create the recurring slot');
  }
}

/** Scoped lookup: a rule is only ever read inside its own organization. */
export async function getSeanceRuleInOrg(ruleId: string, organizationId: string): Promise<TSeanceRule | null> {
  try {
    const [row] = await db
      .select()
      .from(schema.seanceRule)
      .where(and(eq(schema.seanceRule.id, ruleId), eq(schema.seanceRule.organizationId, organizationId)))
      .limit(1);

    return row ?? null;
  } catch (error) {
    console.error('getSeanceRuleInOrg error:', error);
    throw new Error('Failed to get the recurring slot');
  }
}

export async function updateSeanceRule(ruleId: string, data: Partial<TNewSeanceRule>): Promise<TSeanceRule | null> {
  try {
    const [row] = await db
      .update(schema.seanceRule)
      .set({ ...data, updatedAt: new Date().toISOString() })
      .where(eq(schema.seanceRule.id, ruleId))
      .returning();

    return row ?? null;
  } catch (error) {
    console.error('updateSeanceRule error:', error);
    throw new Error('Failed to update the recurring slot');
  }
}

/**
 * Deletes a rule. The séances it produced **stay**: `seance.rule_id` is
 * `on delete set null`, so what was taught remains in the timetable, orphaned
 * rather than erased. Removing them is a separate, explicit gesture — the appel
 * of lot 6 hangs on those lines.
 */
export async function deleteSeanceRule(ruleId: string): Promise<boolean> {
  try {
    const removed = await db
      .delete(schema.seanceRule)
      .where(eq(schema.seanceRule.id, ruleId))
      .returning({ id: schema.seanceRule.id });

    return removed.length > 0;
  } catch (error) {
    console.error('deleteSeanceRule error:', error);
    throw new Error('Failed to delete the recurring slot');
  }
}
