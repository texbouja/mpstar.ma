import type { TNewSeanceRule, TSeanceRule } from '@db/types';
import { and, asc, eq, inArray } from 'drizzle-orm';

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
  subjectName: string | null;
  /** Ceux qui assurent le créneau — une liste, le TIPE se tenant à deux. */
  teachers: { profileId: string; name: string }[];
  /** `null` quand la règle vise la classe entière. */
  groupName: string | null;
}

const ruleSelection = {
  rule: schema.seanceRule,
  cohortName: schema.cohort.name,
  subjectName: schema.subject.name,
  groupName: schema.classGroup.name
};

function toRow(
  row: { rule: TSeanceRule; cohortName: string; subjectName: string | null; groupName: string | null },
  teachers: { profileId: string; name: string }[]
) {
  return {
    ...row.rule,
    cohortName: row.cohortName,
    subjectName: row.subjectName,
    groupName: row.groupName,
    teachers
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
      // Externe pour la même raison que sur les séances : un créneau d'étude
      // n'a pas de matière et doit rester visible.
      .leftJoin(schema.subject, eq(schema.subject.id, schema.seanceRule.subjectId))
      .leftJoin(schema.classGroup, eq(schema.classGroup.id, schema.seanceRule.groupId))
      .where(and(...filters))
      .orderBy(asc(schema.seanceRule.startsAtLocal));

    const byRule = await listTeachersOfRules(rows.map((row) => row.rule.id));

    return rows.map((row) => toRow(row, byRule.get(row.rule.id) ?? []));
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

/** Qui assure ces créneaux, indexé par règle — lu en une fois, comme pour les séances. */
export async function listTeachersOfRules(
  ruleIds: string[]
): Promise<Map<string, { profileId: string; name: string }[]>> {
  if (ruleIds.length === 0) return new Map();

  try {
    const rows = await db
      .select({
        ruleId: schema.seanceRuleTeacher.ruleId,
        profileId: schema.seanceRuleTeacher.profileId,
        name: schema.profile.fullname
      })
      .from(schema.seanceRuleTeacher)
      .innerJoin(schema.profile, eq(schema.profile.id, schema.seanceRuleTeacher.profileId))
      .where(inArray(schema.seanceRuleTeacher.ruleId, ruleIds))
      .orderBy(asc(schema.profile.fullname));

    const byRule = new Map<string, { profileId: string; name: string }[]>();

    for (const row of rows) {
      const known = byRule.get(row.ruleId) ?? [];
      known.push({ profileId: row.profileId, name: row.name });
      byRule.set(row.ruleId, known);
    }

    return byRule;
  } catch (error) {
    console.error('listTeachersOfRules error:', error);
    throw new Error('Failed to read who teaches these slots');
  }
}

/** Remplace l'équipe d'un créneau — l'ensemble entier, jamais une différence. */
export async function setSeanceRuleTeachers(ruleId: string, profileIds: string[]): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(schema.seanceRuleTeacher).where(eq(schema.seanceRuleTeacher.ruleId, ruleId));

      if (profileIds.length === 0) return;

      await tx.insert(schema.seanceRuleTeacher).values(profileIds.map((profileId) => ({ ruleId, profileId })));
    });
  } catch (error) {
    console.error('setSeanceRuleTeachers error:', error);
    throw new Error('Failed to set who teaches this slot');
  }
}

/** L'équipe d'un créneau, à plat — ce que la matérialisation recopie sur chaque séance. */
export async function listRuleTeacherIds(ruleId: string): Promise<string[]> {
  try {
    const rows = await db
      .select({ profileId: schema.seanceRuleTeacher.profileId })
      .from(schema.seanceRuleTeacher)
      .where(eq(schema.seanceRuleTeacher.ruleId, ruleId));

    return rows.map((row) => row.profileId);
  } catch (error) {
    console.error('listRuleTeacherIds error:', error);
    throw new Error('Failed to read who teaches this slot');
  }
}
