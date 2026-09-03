import type { TCreateSubject, TReorderSubjects, TUpdateSubject } from '@cio/utils/validation/assessment';
import {
  createSubject,
  deleteSubject,
  getSubjectById,
  listSubjects,
  listSubjectsByIds,
  reorderSubjects,
  updateSubject
} from '@cio/db/queries/assessment';
import type { TSubject } from '@cio/db/types';

import { AppError, ErrorCodes } from '@api/utils/errors';

/**
 * The subjects an organization teaches. Reference data the scolarité keeps, on
 * the same capability as the terms: both are the September act of cutting the
 * year into the shapes everything else is read through.
 */

/** A subject of another organization is a 404, never a 403 — as for a term. */
async function requireSubjectInOrg(subjectId: string, organizationId: string): Promise<TSubject> {
  const found = await getSubjectById(subjectId);
  if (!found || found.organizationId !== organizationId) {
    throw new AppError('Subject not found', ErrorCodes.SUBJECT_NOT_FOUND, 404);
  }

  return found;
}

/**
 * Refuses a duplicate name before the unique index does, so the answer names the
 * field instead of surfacing a constraint violation the client cannot read.
 */
async function assertNameFree(organizationId: string, name: string, excludeSubjectId?: string): Promise<void> {
  const subjects = await listSubjects(organizationId);
  const taken = subjects.some((item) => item.id !== excludeSubjectId && item.name === name);

  if (taken) {
    throw new AppError('A subject with this name already exists', ErrorCodes.SUBJECT_NAME_TAKEN, 409, 'name');
  }
}

export async function listSubjectsService(organizationId: string): Promise<TSubject[]> {
  return listSubjects(organizationId);
}

export async function createSubjectService(organizationId: string, data: TCreateSubject): Promise<TSubject> {
  const name = data.name.trim();
  await assertNameFree(organizationId, name);

  const existingSubjects = await listSubjects(organizationId);
  const nextPosition = existingSubjects.length;
  const created = await createSubject({
    organizationId,
    name,
    shortName: data.shortName.trim(),
    position: nextPosition
  });

  if (!created) {
    throw new AppError('Failed to create subject', ErrorCodes.SUBJECT_CREATE_FAILED, 500);
  }

  return created;
}

export async function updateSubjectService(
  subjectId: string,
  organizationId: string,
  data: TUpdateSubject
): Promise<TSubject> {
  await requireSubjectInOrg(subjectId, organizationId);

  const name = data.name?.trim();
  if (name) {
    await assertNameFree(organizationId, name, subjectId);
  }

  const shortName = data.shortName?.trim();
  const updated = await updateSubject(subjectId, {
    ...(name ? { name } : {}),
    ...(shortName ? { shortName } : {})
  });

  if (!updated) {
    throw new AppError('Failed to update subject', ErrorCodes.SUBJECT_UPDATE_FAILED, 500);
  }

  return updated;
}

export async function deleteSubjectService(subjectId: string, organizationId: string): Promise<TSubject> {
  await requireSubjectInOrg(subjectId, organizationId);

  const deleted = await deleteSubject(subjectId);
  if (!deleted) {
    throw new AppError('Failed to delete subject', ErrorCodes.SUBJECT_DELETE_FAILED, 500);
  }

  return deleted;
}

/**
 * Applies a new order.
 *
 * The payload must name every subject of the organization exactly once: a
 * partial list would leave the rows it omits holding positions that now collide
 * with the ones it moved, and the next read would order them arbitrarily. The
 * refusal is explicit rather than a silent best effort.
 */
export async function reorderSubjectsService(organizationId: string, data: TReorderSubjects): Promise<TSubject[]> {
  const requestedIds = data.subjectIds;
  const uniqueIds = new Set(requestedIds);
  const existingSubjects = await listSubjects(organizationId);
  const ownedIds = await listSubjectsByIds(organizationId, requestedIds);

  const namesEveryRowOnce =
    uniqueIds.size === requestedIds.length &&
    ownedIds.length === requestedIds.length &&
    existingSubjects.length === requestedIds.length;

  if (!namesEveryRowOnce) {
    throw new AppError(
      'A reorder must list every subject of the organization exactly once',
      ErrorCodes.SUBJECT_REORDER_MISMATCH,
      400
    );
  }

  await reorderSubjects(requestedIds);

  return listSubjects(organizationId);
}
