import { Context, Next } from 'hono';

import { ErrorCodes } from '@api/utils/errors';
import { COURSE_GATE, courseGateAllows } from '@cio/utils/constants';
import { getCourseAccess, getGroupMemberIdByCourseAndProfile } from '@cio/db/queries/group';
import { getLessonCommentAuthorGroupMemberId } from '@cio/db/queries/lesson';

/**
 * Middleware: a lesson comment is edited or deleted by its author, or by
 * someone who may moderate the course — its team, or the organization's admin.
 *
 * Course membership alone is not enough, which is what the routes checked
 * before: any enrolled learner could rewrite a classmate's comment, or the
 * teacher's. Moderating someone else's words is administration, not authoring,
 * hence the ADMINISTER gate rather than WRITE.
 *
 * Requires authMiddleware first. Expects `courseId` and `commentId` params.
 */
export const lessonCommentAuthorOrTeamMiddleware = async (c: Context, next: Next) => {
  try {
    const user = c.get('user');
    if (!user) {
      return c.json({ success: false, error: 'Unauthorized', code: 'UNAUTHORIZED' }, 401);
    }

    const courseId = c.req.param('courseId');
    const commentId = Number(c.req.param('commentId'));
    if (!courseId || !Number.isFinite(commentId)) {
      return c.json({ success: false, error: 'Comment ID is required', code: 'COMMENT_ID_REQUIRED' }, 400);
    }

    const authorGroupMemberId = await getLessonCommentAuthorGroupMemberId(commentId);
    if (authorGroupMemberId === undefined) {
      return c.json({ success: false, error: 'Comment not found', code: ErrorCodes.NOT_FOUND }, 404);
    }

    const callerGroupMemberId = await getGroupMemberIdByCourseAndProfile(courseId, user.id);
    if (authorGroupMemberId && callerGroupMemberId && authorGroupMemberId === callerGroupMemberId) {
      return next();
    }

    const access = await getCourseAccess(courseId, user.id);
    if (courseGateAllows(COURSE_GATE.ADMINISTER, access)) {
      return next();
    }

    return c.json({ success: false, error: 'Unauthorized', code: ErrorCodes.UNAUTHORIZED }, 403);
  } catch (error) {
    console.error('Error in lessonCommentAuthorOrTeamMiddleware:', error);
    return c.json(
      { success: false, error: 'Failed to verify comment access', code: 'COMMENT_ACCESS_CHECK_FAILED' },
      500
    );
  }
};
