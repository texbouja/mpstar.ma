import { AppError, ErrorCodes } from '@api/utils/errors';
import { getMarksByCourseId } from '@cio/db/queries/mark';
import type { GradebookViewer } from './gradebook';

/**
 * Gets marks for a course
 * Marks are computed from submissions and exercises using a database function
 *
 * A mark is per-student data: a teacher or the organization's admin reads the
 * course, a learner reads only their own rows. The scope comes from the
 * caller's relation to the course (`courseDataScope`).
 *
 * @param courseId Course ID
 * @param viewer Which rows the caller may read, and the membership they own
 * @returns Array of mark records
 */
export async function getMarks(courseId: string, viewer: GradebookViewer) {
  if (viewer.scope === 'none') {
    throw new AppError('Not allowed to read these marks', ErrorCodes.UNAUTHORIZED, 403);
  }

  try {
    const marks = await getMarksByCourseId(courseId);
    if (viewer.scope === 'all') return marks;

    return marks.filter((mark) => mark.groupmemberId === viewer.groupMemberId);
  } catch (error) {
    throw new AppError(error instanceof Error ? error.message : 'Failed to get marks', ErrorCodes.INTERNAL_ERROR, 500);
  }
}
