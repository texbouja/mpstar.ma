import type { TClassGroup } from '@db/types';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';

import * as schema from '@db/schema';
import { db } from '@db/drizzle';

/**
 * Le découpage d'une classe : groupes de TP, trinômes de colle.
 *
 * Rien ici ne dit qui est élève de l'établissement — `cohort_member` seul le
 * dit. Ces tables disent comment une classe se subdivise, et rien d'autre.
 */

/** Un groupe tel que l'écran de gestion le montre, avec son effectif. */
export interface ClassGroupRow {
  id: string;
  cohortId: string;
  kind: string;
  name: string;
  position: number;
  memberCount: number;
}

/** Un membre d'un groupe, nommé. */
export interface ClassGroupMemberRow {
  classGroupId: string;
  profileId: string;
  fullname: string;
  /** Nullable en base : un profil créé par invitation peut n'avoir pas d'adresse. */
  email: string | null;
}

/** Les groupes d'une classe, ou de toute l'organisation quand `cohortId` est absent. */
export async function listClassGroups(organizationId: string, cohortId?: string): Promise<ClassGroupRow[]> {
  try {
    const filters = [eq(schema.classGroup.organizationId, organizationId)];

    if (cohortId) filters.push(eq(schema.classGroup.cohortId, cohortId));

    const rows = await db
      .select({
        id: schema.classGroup.id,
        cohortId: schema.classGroup.cohortId,
        kind: schema.classGroup.kind,
        name: schema.classGroup.name,
        position: schema.classGroup.position,
        memberCount: sql<number>`count(${schema.classGroupMember.id})::int`
      })
      .from(schema.classGroup)
      .leftJoin(schema.classGroupMember, eq(schema.classGroupMember.classGroupId, schema.classGroup.id))
      .where(and(...filters))
      .groupBy(schema.classGroup.id)
      .orderBy(asc(schema.classGroup.kind), asc(schema.classGroup.position), asc(schema.classGroup.name));

    return rows.map((row) => ({ ...row, memberCount: Number(row.memberCount) }));
  } catch (error) {
    console.error('listClassGroups error:', error);
    throw new Error('Failed to list the class groups');
  }
}

/** Un groupe seul — lu avant d'écrire, pour vérifier qu'il est bien de cette classe. */
export async function getClassGroup(organizationId: string, groupId: string): Promise<TClassGroup | null> {
  try {
    const [row] = await db
      .select()
      .from(schema.classGroup)
      .where(and(eq(schema.classGroup.organizationId, organizationId), eq(schema.classGroup.id, groupId)))
      .limit(1);

    return row ?? null;
  } catch (error) {
    console.error('getClassGroup error:', error);
    throw new Error('Failed to read the class group');
  }
}

export async function createClassGroup(data: {
  organizationId: string;
  cohortId: string;
  kind: string;
  name: string;
  position: number;
}): Promise<TClassGroup | null> {
  try {
    const [row] = await db.insert(schema.classGroup).values(data).returning();

    return row ?? null;
  } catch (error) {
    console.error('createClassGroup error:', error);
    throw new Error('Failed to create the class group');
  }
}

export async function updateClassGroup(
  organizationId: string,
  groupId: string,
  data: { name?: string; position?: number }
): Promise<TClassGroup | null> {
  try {
    const [row] = await db
      .update(schema.classGroup)
      .set(data)
      .where(and(eq(schema.classGroup.organizationId, organizationId), eq(schema.classGroup.id, groupId)))
      .returning();

    return row ?? null;
  } catch (error) {
    console.error('updateClassGroup error:', error);
    throw new Error('Failed to update the class group');
  }
}

/**
 * Supprime un groupe.
 *
 * Ses membres partent avec lui (`cascade`) et les séances qui le visaient
 * redeviennent des séances de classe entière (`set null`) : elles restent
 * visibles et corrigeables plutôt que de disparaître avec le découpage.
 */
export async function deleteClassGroup(organizationId: string, groupId: string): Promise<boolean> {
  try {
    const rows = await db
      .delete(schema.classGroup)
      .where(and(eq(schema.classGroup.organizationId, organizationId), eq(schema.classGroup.id, groupId)))
      .returning({ id: schema.classGroup.id });

    return rows.length > 0;
  } catch (error) {
    console.error('deleteClassGroup error:', error);
    throw new Error('Failed to delete the class group');
  }
}

/** Les membres de plusieurs groupes d'un coup — l'écran les affiche côte à côte. */
export async function listClassGroupMembers(groupIds: string[]): Promise<ClassGroupMemberRow[]> {
  if (groupIds.length === 0) return [];

  try {
    return await db
      .select({
        classGroupId: schema.classGroupMember.classGroupId,
        profileId: schema.classGroupMember.profileId,
        fullname: schema.profile.fullname,
        email: schema.profile.email
      })
      .from(schema.classGroupMember)
      .innerJoin(schema.profile, eq(schema.profile.id, schema.classGroupMember.profileId))
      .where(inArray(schema.classGroupMember.classGroupId, groupIds))
      .orderBy(asc(schema.profile.fullname));
  } catch (error) {
    console.error('listClassGroupMembers error:', error);
    throw new Error('Failed to list the class group members');
  }
}

/**
 * Remplace la composition d'un groupe.
 *
 * **« Au plus un groupe par classe et par nature » se tient ici**, pas dans un
 * index : inscrire un élève dans un groupe de TP le retire de tout autre groupe
 * de TP de la même classe, dans la même transaction. La règle devient alors
 * impossible à enfreindre plutôt que refusée après coup — et l'écran n'a pas à
 * demander à l'utilisateur de défaire d'abord.
 */
export async function setClassGroupMembers(
  group: { id: string; cohortId: string; kind: string },
  profileIds: string[]
): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(schema.classGroupMember).where(eq(schema.classGroupMember.classGroupId, group.id));

      if (profileIds.length === 0) return;

      const siblings = await tx
        .select({ id: schema.classGroup.id })
        .from(schema.classGroup)
        .where(and(eq(schema.classGroup.cohortId, group.cohortId), eq(schema.classGroup.kind, group.kind)));

      const siblingIds = siblings.map((row) => row.id).filter((id) => id !== group.id);

      if (siblingIds.length > 0) {
        await tx
          .delete(schema.classGroupMember)
          .where(
            and(
              inArray(schema.classGroupMember.classGroupId, siblingIds),
              inArray(schema.classGroupMember.profileId, profileIds)
            )
          );
      }

      await tx
        .insert(schema.classGroupMember)
        .values(profileIds.map((profileId) => ({ classGroupId: group.id, profileId })));
    });
  } catch (error) {
    console.error('setClassGroupMembers error:', error);
    throw new Error('Failed to set the class group members');
  }
}

/** Les identifiants des élèves d'un groupe — ce que l'appel du lot 6 lira. */
export async function listClassGroupMemberIds(groupId: string): Promise<string[]> {
  try {
    const rows = await db
      .select({ profileId: schema.classGroupMember.profileId })
      .from(schema.classGroupMember)
      .where(eq(schema.classGroupMember.classGroupId, groupId));

    return rows.map((row) => row.profileId);
  } catch (error) {
    console.error('listClassGroupMemberIds error:', error);
    throw new Error('Failed to read the class group members');
  }
}
