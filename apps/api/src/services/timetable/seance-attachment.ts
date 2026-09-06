import type { TCreateSeanceAttachment } from '@cio/utils/validation/timetable';
import {
  createSeanceAttachment,
  deleteSeanceAttachment,
  getSeanceAttachment,
  getSeanceInOrg,
  listSeanceAttachments,
  listTeachersOfSeances,
  updateSeance
} from '@cio/db/queries/timetable';
import { listClassGroupMemberIds } from '@cio/db/queries/timetable';
import { listCohortIdsForMember } from '@cio/db/queries/cohort';
import { CAPABILITY, hasCapability } from '@cio/utils/constants';

import { AppError, ErrorCodes } from '@api/utils/errors';

/**
 * Ce qu'on dépose sur une séance, et qui peut le voir.
 *
 * Deux gardes portent tout le sens de ce module, et elles ne se ressemblent
 * pas : l'une décide **qui lit**, l'autre protège la pièce jointe contre la
 * mécanique de régénération des règles.
 */

/** Qui regarde, et à quel titre. */
export interface AttachmentViewer {
  profileId: string;
  roleId: number | undefined;
}

async function requireSeance(seanceId: string, organizationId: string) {
  const seance = await getSeanceInOrg(seanceId, organizationId);

  if (!seance) {
    throw new AppError('Séance not found', ErrorCodes.SEANCE_NOT_FOUND, 404);
  }

  return seance;
}

/**
 * Cette personne peut-elle lire ce qui est déposé sur cette séance ?
 *
 * Trois portes, et une seule suffit :
 *
 * - **qui pose l'emploi du temps** lit tout, comme partout ailleurs ;
 * - **le professeur de la séance** — y compris le second d'un TIPE, d'où la
 *   lecture de la liaison plutôt que d'une colonne ;
 * - **l'élève de la classe**, et si la séance vise un groupe, **l'élève de ce
 *   groupe seulement**. C'est là que `group_id` gagne sa place : sans lui, un
 *   sujet déposé sur le TP du groupe A s'ouvrirait à la classe entière.
 */
async function canRead(
  seance: { id: string; cohortId: string; groupId: string | null; organizationId: string },
  viewer: AttachmentViewer
): Promise<boolean> {
  if (hasCapability(viewer.roleId, CAPABILITY.TIMETABLE_WRITE)) return true;

  const teachers = await listTeachersOfSeances([seance.id]);
  if ((teachers.get(seance.id) ?? []).some((member) => member.profileId === viewer.profileId)) return true;

  const cohortIds = await listCohortIdsForMember(viewer.profileId, seance.organizationId);
  const inClass = cohortIds.includes(seance.cohortId);

  if (!inClass) return false;
  if (!seance.groupId) return true;

  const groupMembers = await listClassGroupMemberIds(seance.groupId);

  return groupMembers.includes(viewer.profileId);
}

/**
 * Qui peut déposer : celui qui assure l'heure, et la scolarité.
 *
 * Le professeur est en lecture seule sur les **notes** ; déposer un sujet est
 * son geste, pas celui du service, et le lui refuser viderait la fonctionnalité
 * de son sens.
 */
async function requireCanAttach(seance: { id: string }, viewer: AttachmentViewer) {
  if (hasCapability(viewer.roleId, CAPABILITY.TIMETABLE_WRITE)) return;

  const teachers = await listTeachersOfSeances([seance.id]);

  if (!(teachers.get(seance.id) ?? []).some((member) => member.profileId === viewer.profileId)) {
    throw new AppError('This séance is not yours', ErrorCodes.FORBIDDEN, 403);
  }
}

export async function listSeanceAttachmentsService(seanceId: string, organizationId: string, viewer: AttachmentViewer) {
  const seance = await requireSeance(seanceId, organizationId);

  if (!(await canRead(seance, viewer))) {
    throw new AppError('This séance is not yours', ErrorCodes.FORBIDDEN, 403);
  }

  return listSeanceAttachments(seanceId);
}

/**
 * Dépose une pièce jointe — **et détache la séance**.
 *
 * C'est la garde qui compte. Éditer une règle supprime ses occurrences futures
 * non détachées et les réécrit avec de nouveaux identifiants ; le `cascade` de
 * la clé étrangère emporterait alors la pièce jointe. Corriger la salle d'un
 * créneau ferait donc disparaître le sujet du lundi suivant, sans un mot et
 * sans que personne fasse le lien entre les deux gestes.
 *
 * Déposer un document sur le lundi 14, c'est décider quelque chose pour ce
 * jour-là — exactement ce que `is_detached` veut dire depuis le lot 5.
 */
export async function createSeanceAttachmentService(
  seanceId: string,
  organizationId: string,
  viewer: AttachmentViewer,
  data: TCreateSeanceAttachment
) {
  const seance = await requireSeance(seanceId, organizationId);
  await requireCanAttach(seance, viewer);

  const existing = await listSeanceAttachments(seanceId);

  const created = await createSeanceAttachment({
    seanceId,
    kind: data.kind,
    assetId: data.assetId ?? null,
    url: data.url ?? null,
    title: data.title,
    position: existing.length,
    byteSize: data.byteSize ?? null,
    mimeType: data.mimeType ?? null,
    createdByProfileId: viewer.profileId
  });

  if (!created) {
    throw new AppError('Failed to attach this to the séance', ErrorCodes.SEANCE_UPDATE_FAILED, 500);
  }

  if (!seance.isDetached) {
    await updateSeance(seanceId, { isDetached: true });
  }

  return created;
}

export async function deleteSeanceAttachmentService(
  seanceId: string,
  attachmentId: string,
  organizationId: string,
  viewer: AttachmentViewer
) {
  const seance = await requireSeance(seanceId, organizationId);
  await requireCanAttach(seance, viewer);

  const attachment = await getSeanceAttachment(attachmentId);
  if (!attachment || attachment.seanceId !== seanceId) {
    throw new AppError('Attachment not found', ErrorCodes.SEANCE_NOT_FOUND, 404);
  }

  const removed = await deleteSeanceAttachment(attachmentId, seanceId);
  if (!removed) {
    throw new AppError('Attachment not found', ErrorCodes.SEANCE_NOT_FOUND, 404);
  }

  return { removed: true };
}
