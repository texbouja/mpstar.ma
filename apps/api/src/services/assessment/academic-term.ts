import type { TCreateAcademicTerm, TUpdateAcademicTerm } from '@cio/utils/validation/assessment';
import {
  createAcademicTerm,
  deleteAcademicTerm,
  findOverlappingAcademicTerms,
  getAcademicTermById,
  listAcademicTerms,
  updateAcademicTerm
} from '@cio/db/queries/assessment';
import type { TAcademicTerm } from '@cio/db/types';

import { AppError, ErrorCodes } from '@api/utils/errors';

/**
 * The academic terms of an organization — the periods a bulletin is drawn on.
 *
 * Two rules live here rather than in validation, and for the same reason: both
 * are statements about rows other than the one being written.
 */

/** Today, as the `YYYY-MM-DD` string the date columns are compared against. */
function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/** A term of another organization is a 404, never a 403 — as for an assessment. */
async function requireTermInOrg(termId: string, organizationId: string): Promise<TAcademicTerm> {
  const found = await getAcademicTermById(termId);
  if (!found || found.organizationId !== organizationId) {
    throw new AppError('Academic term not found', ErrorCodes.ACADEMIC_TERM_NOT_FOUND, 404);
  }

  return found;
}

/**
 * Refuses a period that overlaps an existing one, naming the conflict.
 *
 * Not a database exclusion constraint: the message has to say *which* term is in
 * the way, which a constraint violation cannot. Two overlapping periods would
 * count the same mark and the same absence twice — this is the rule that keeps
 * a bulletin honest.
 */
async function assertNoOverlap(
  organizationId: string,
  startsOn: string,
  endsOn: string,
  excludeTermId?: string
): Promise<void> {
  const conflicts = await findOverlappingAcademicTerms(organizationId, startsOn, endsOn, excludeTermId);
  if (conflicts.length === 0) return;

  const conflictNames = conflicts.map((term) => term.name).join(', ');

  throw new AppError(`This period overlaps an existing term: ${conflictNames}`, ErrorCodes.ACADEMIC_TERM_OVERLAP, 409);
}

export async function listAcademicTermsService(organizationId: string): Promise<TAcademicTerm[]> {
  return listAcademicTerms(organizationId);
}

/**
 * The term whose inclusive interval contains today, or `null` when none does.
 *
 * Null rather than an exception or a fallback to the first period: a year not
 * yet started, a gap between two terms and a year already over are all normal
 * states, and each screen decides what to show for them. Computed once here so
 * three pages cannot end up disagreeing about which period is current.
 */
export async function getCurrentAcademicTermService(organizationId: string): Promise<TAcademicTerm | null> {
  const terms = await listAcademicTerms(organizationId);
  const now = today();

  return terms.find((term) => term.startsOn <= now && now <= term.endsOn) ?? null;
}

export async function createAcademicTermService(
  organizationId: string,
  data: TCreateAcademicTerm
): Promise<TAcademicTerm> {
  await assertNoOverlap(organizationId, data.startsOn, data.endsOn);

  const existingTerms = await listAcademicTerms(organizationId);
  const nextPosition = existingTerms.length;
  const created = await createAcademicTerm({ ...data, organizationId, position: nextPosition });

  if (!created) {
    throw new AppError('Failed to create academic term', ErrorCodes.ACADEMIC_TERM_CREATE_FAILED, 500);
  }

  return created;
}

export async function updateAcademicTermService(
  termId: string,
  organizationId: string,
  data: TUpdateAcademicTerm
): Promise<TAcademicTerm> {
  await requireTermInOrg(termId, organizationId);
  await assertNoOverlap(organizationId, data.startsOn, data.endsOn, termId);

  const updated = await updateAcademicTerm(termId, data);
  if (!updated) {
    throw new AppError('Failed to update academic term', ErrorCodes.ACADEMIC_TERM_UPDATE_FAILED, 500);
  }

  return updated;
}

export async function deleteAcademicTermService(termId: string, organizationId: string): Promise<TAcademicTerm> {
  await requireTermInOrg(termId, organizationId);

  const deleted = await deleteAcademicTerm(termId);
  if (!deleted) {
    throw new AppError('Failed to delete academic term', ErrorCodes.ACADEMIC_TERM_DELETE_FAILED, 500);
  }

  return deleted;
}
