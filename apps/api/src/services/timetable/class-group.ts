import type { TCreateClassGroup, TSetClassGroupMembers, TUpdateClassGroup } from '@cio/utils/validation/timetable';
import {
  createClassGroup,
  deleteClassGroup,
  getClassGroup,
  listClassGroupMembers,
  listClassGroups,
  setClassGroupMembers,
  updateClassGroup
} from '@cio/db/queries/timetable';
import { getCohortById } from '@cio/db/queries/cohort';
import { listProfileIdsInCohorts } from '@cio/db/queries/assessment';

import { AppError, ErrorCodes } from '@api/utils/errors';

/**
 * Le découpage d'une classe — groupes de TP, trinômes de colle.
 *
 * Deux gardes portent tout le sens de ce module, et elles disent la même chose
 * dans les deux sens : **un groupe appartient à une classe**, et **ses membres
 * sont membres de cette classe**. Sans la première, on rattacherait une séance
 * de MPSI 1 à un groupe de PCSI 2 ; sans la seconde, `class_group_member`
 * deviendrait une seconde appartenance à l'établissement, ce que l'invariant 5
 * refuse.
 */

async function requireClassInOrg(cohortId: string, organizationId: string) {
  const cohort = await getCohortById(cohortId);

  if (!cohort || cohort.organizationId !== organizationId || !cohort.niveau) {
    throw new AppError('Class not found', ErrorCodes.CLASS_NOT_FOUND, 404, 'cohortId');
  }

  return cohort;
}

async function requireGroupInOrg(groupId: string, organizationId: string) {
  const group = await getClassGroup(organizationId, groupId);

  if (!group) {
    throw new AppError('Group not found', ErrorCodes.CLASS_GROUP_NOT_FOUND, 404, 'groupId');
  }

  return group;
}

/**
 * Le groupe visé par une séance appartient-il bien à la classe visée ?
 *
 * Appelée depuis le service des séances. `null` passe : viser la classe entière
 * est le cas courant, pas une omission.
 */
export async function requireGroupInClass(
  groupId: string | null | undefined,
  cohortId: string,
  organizationId: string
): Promise<void> {
  if (!groupId) return;

  const group = await requireGroupInOrg(groupId, organizationId);

  if (group.cohortId !== cohortId) {
    throw new AppError('This group belongs to another class', ErrorCodes.CLASS_GROUP_NOT_FOUND, 404, 'groupId');
  }
}

/** Les groupes d'une classe, ou de toutes, avec leur effectif. */
export async function listClassGroupsService(organizationId: string, cohortId?: string) {
  if (cohortId) await requireClassInOrg(cohortId, organizationId);

  return listClassGroups(organizationId, cohortId);
}

export async function createClassGroupService(organizationId: string, data: TCreateClassGroup) {
  await requireClassInOrg(data.cohortId, organizationId);

  const created = await createClassGroup({
    organizationId,
    cohortId: data.cohortId,
    kind: data.kind,
    name: data.name,
    position: data.position
  });

  if (!created) {
    throw new AppError('Failed to create the group', ErrorCodes.CLASS_GROUP_CREATE_FAILED, 500);
  }

  return created;
}

export async function updateClassGroupService(organizationId: string, groupId: string, data: TUpdateClassGroup) {
  await requireGroupInOrg(groupId, organizationId);

  const updated = await updateClassGroup(organizationId, groupId, data);

  if (!updated) {
    throw new AppError('Group not found', ErrorCodes.CLASS_GROUP_NOT_FOUND, 404);
  }

  return updated;
}

/**
 * Supprime un groupe.
 *
 * Les séances qui le visaient redeviennent des séances de classe entière plutôt
 * que de disparaître : une heure au tableau reste une heure au tableau, même si
 * le découpage change.
 */
export async function deleteClassGroupService(organizationId: string, groupId: string) {
  await requireGroupInOrg(groupId, organizationId);

  const removed = await deleteClassGroup(organizationId, groupId);

  if (!removed) {
    throw new AppError('Group not found', ErrorCodes.CLASS_GROUP_NOT_FOUND, 404);
  }

  return { removed: true };
}

/** La composition d'un groupe, nommée. */
export async function listClassGroupMembersService(organizationId: string, groupId: string) {
  await requireGroupInOrg(groupId, organizationId);

  return listClassGroupMembers([groupId]);
}

/**
 * Écrit la composition d'un groupe, en entier.
 *
 * **Chaque élève proposé doit être élève de la classe.** C'est la garde qui
 * empêche `class_group_member` de devenir une appartenance parallèle : un
 * groupe ne recrute pas, il découpe.
 */
export async function setClassGroupMembersService(
  organizationId: string,
  groupId: string,
  data: TSetClassGroupMembers
) {
  const group = await requireGroupInOrg(groupId, organizationId);

  if (data.profileIds.length > 0) {
    const inClass = new Set(await listProfileIdsInCohorts([group.cohortId]));
    const strangers = data.profileIds.filter((profileId) => !inClass.has(profileId));

    if (strangers.length > 0) {
      throw new AppError(
        'One of these pupils is not in this class',
        ErrorCodes.CLASS_GROUP_MEMBER_NOT_IN_CLASS,
        400,
        'profileIds'
      );
    }
  }

  await setClassGroupMembers({ id: group.id, cohortId: group.cohortId, kind: group.kind }, data.profileIds);

  return { groupId, profileIds: data.profileIds };
}
