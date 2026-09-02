import { Hono } from '@api/utils/hono';
import { authMiddleware } from '@api/middlewares/auth';
import { courseGate } from '@api/middlewares/course-gate';
import { getGradebook } from '@api/services/mark/gradebook';
import { getGroupMemberIdByCourseAndProfile } from '@cio/db/queries/group';
import { getMarks } from '@api/services/mark';
import { handleError } from '@api/utils/errors';
import { COURSE_GATE, courseDataScope } from '@cio/utils/constants';
import type { Context } from 'hono';

/**
 * Resolves which mark rows the caller may read. The gate above has already put
 * their relation to the course on the context, so this costs one extra query
 * only for a learner, to find the membership their submissions are keyed on.
 */
async function resolveMarkViewer(c: Context, courseId: string) {
  const user = c.get('user')!;
  const access = c.get('courseAccess');
  const scope = access ? courseDataScope(access) : 'none';

  if (scope !== 'own') {
    return { scope, groupMemberId: null };
  }

  const groupMemberId = await getGroupMemberIdByCourseAndProfile(courseId, user.id);

  return { scope, groupMemberId };
}

export const markRouter = new Hono()
  .get('/gradebook', authMiddleware, courseGate(COURSE_GATE.READ), async (c) => {
    try {
      const courseId = c.req.param('courseId')!;
      const viewer = await resolveMarkViewer(c, courseId);
      const gradebook = await getGradebook(courseId, viewer);

      return c.json({ success: true, data: gradebook }, 200);
    } catch (error) {
      return handleError(c, error, 'Failed to get gradebook');
    }
  })
  .get('/', authMiddleware, courseGate(COURSE_GATE.READ), async (c) => {
    try {
      const courseId = c.req.param('courseId')!;
      const viewer = await resolveMarkViewer(c, courseId);
      const marks = await getMarks(courseId, viewer);

      return c.json({ success: true, data: marks }, 200);
    } catch (error) {
      return handleError(c, error, 'Failed to get marks');
    }
  });
