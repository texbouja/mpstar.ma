import {
  type AssessmentMessageRow,
  createAssessmentMessage,
  deleteAssessmentMessage,
  getAssessmentInOrg,
  getAssessmentMessage,
  listAssessmentMessages,
  listCohortsForAssessments
} from '@cio/db/queries/assessment';
import type { TPostAssessmentMessage } from '@cio/utils/validation/assessment';

import { AppError, ErrorCodes } from '@api/utils/errors';
import { type LedgerViewer, isAssessmentVisible, visibleCohortIdsForViewer } from './scope';

/**
 * The thread carried by a paper: a teacher's demande de rectification, and the
 * scolarité's answer.
 *
 * There is no state machine here, and that is the decision — asked for on
 * 4 September 2026: « le prof envoie une rectification par message textuel, le
 * staff la voit et agit en conséquence ». A queue with statuses would have been
 * a lot to build for a message two people exchange about a paper they both have
 * open.
 */

/**
 * Reading or writing on a paper's thread asks exactly what reading the paper
 * asks: it must exist in this organization, and be inside the reader's portée.
 * A paper outside it is a 404 here too.
 */
async function requireVisibleAssessment(assessmentId: string, organizationId: string, viewer: LedgerViewer) {
  const assessment = await getAssessmentInOrg(assessmentId, organizationId);
  if (!assessment) {
    throw new AppError('Assessment not found', ErrorCodes.ASSESSMENT_NOT_FOUND, 404);
  }

  const visibleCohortIds = await visibleCohortIdsForViewer(viewer, organizationId);
  if (visibleCohortIds === null) return assessment;

  const cohorts = await listCohortsForAssessments([assessmentId]);
  const cohortIds = (cohorts.get(assessmentId) ?? []).map((cohort) => cohort.cohortId);

  if (!isAssessmentVisible(cohortIds, visibleCohortIds)) {
    throw new AppError('Assessment not found', ErrorCodes.ASSESSMENT_NOT_FOUND, 404);
  }

  return assessment;
}

export async function listAssessmentMessagesService(
  assessmentId: string,
  organizationId: string,
  viewer: LedgerViewer
): Promise<AssessmentMessageRow[]> {
  await requireVisibleAssessment(assessmentId, organizationId, viewer);

  return listAssessmentMessages(assessmentId);
}

/**
 * Posts a message. The author comes from the session, never from the payload —
 * the same rule as `reportedByProfileId` on a mark: who said something is part
 * of the record.
 */
export async function postAssessmentMessageService(
  assessmentId: string,
  organizationId: string,
  viewer: LedgerViewer,
  data: TPostAssessmentMessage
): Promise<AssessmentMessageRow[]> {
  await requireVisibleAssessment(assessmentId, organizationId, viewer);

  const created = await createAssessmentMessage({
    assessmentId,
    authorProfileId: viewer.profileId,
    content: data.content
  });

  if (!created) {
    throw new AppError('Failed to post the message', ErrorCodes.ASSESSMENT_MESSAGE_NOT_FOUND, 500);
  }

  return listAssessmentMessages(assessmentId);
}

/**
 * Deletes a message — **only the author's own**.
 *
 * 403 rather than 404 when it belongs to someone else: the row is not a secret
 * to anyone who reads the thread, and pretending it does not exist would tell
 * the same person a different story on the next reload. The scolarité answers a
 * message; it does not erase what it was told.
 */
export async function deleteAssessmentMessageService(
  assessmentId: string,
  organizationId: string,
  viewer: LedgerViewer,
  messageId: string
): Promise<AssessmentMessageRow[]> {
  await requireVisibleAssessment(assessmentId, organizationId, viewer);

  const message = await getAssessmentMessage(messageId, assessmentId);
  if (!message) {
    throw new AppError('Message not found', ErrorCodes.ASSESSMENT_MESSAGE_NOT_FOUND, 404);
  }

  if (message.authorProfileId !== viewer.profileId) {
    throw new AppError('This message belongs to someone else', ErrorCodes.ASSESSMENT_MESSAGE_NOT_AUTHOR, 403);
  }

  await deleteAssessmentMessage(messageId);

  return listAssessmentMessages(assessmentId);
}
