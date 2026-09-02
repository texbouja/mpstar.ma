import { Context, Next } from 'hono';

import { ErrorCodes } from '@api/utils/errors';
import { ensureProgramCourseAccess } from '@cio/core/services/course/course';
import { getCourseAccess } from '@cio/db/queries/group';
import { COURSE_GATE, type CourseGate, courseGateAllows, isCeilingRefusal } from '@cio/utils/constants';

/**
 * Middleware factory: resolves what the caller is to this course, then looks
 * the answer up in the access matrix (`@cio/utils/constants/course-access`).
 * Built on the model of `orgCapabilityMiddleware`, one gate above it: that one
 * asks what a role may do in an organization, this one what a person may do to
 * one course.
 *
 * The resolved relation is left on the context as `courseAccess`, so handlers
 * and services below never re-query it — notably the per-student reads, which
 * need the scope rather than the gate (`courseDataScope`).
 *
 * Requires authMiddleware first. Reads `courseId` from the route params, or
 * from the query string for the routes mounted without it.
 */
export const courseGate = (gate: CourseGate) => {
  return async (c: Context, next: Next) => {
    try {
      const user = c.get('user');
      if (!user) {
        return c.json({ success: false, error: 'Unauthorized', code: 'UNAUTHORIZED' }, 401);
      }

      const courseId = c.req.param('courseId') || c.req.query('courseId');
      if (!courseId) {
        return c.json({ success: false, error: 'Course ID is required', code: 'COURSE_ID_REQUIRED' }, 400);
      }

      const access = await getCourseAccess(courseId, user.id);
      c.set('courseAccess', access);

      if (courseGateAllows(gate, access)) {
        return next();
      }

      // Program membership can stand in for a course row, but only for reading:
      // it enrols the learner, it never makes them an author.
      if (gate === COURSE_GATE.READ) {
        const backfilledFromProgram = await ensureProgramCourseAccess(courseId, user.id);
        if (backfilledFromProgram) {
          const refreshed = await getCourseAccess(courseId, user.id);
          c.set('courseAccess', refreshed);

          return next();
        }
      }

      // A team member refused by the organization ceiling is a data problem, not
      // a permission decision: the teacher sees their own course read-only with
      // nothing to explain it. Grant nothing, but leave a trace to act on.
      if (isCeilingRefusal(access)) {
        console.error(
          `courseGate: team member ${user.id} refused on course ${courseId} — organization role ${access.orgRoleId ?? 'none'} holds no course:content:write. Check their organization membership.`
        );
      }

      return c.json({ success: false, error: 'Unauthorized', code: ErrorCodes.UNAUTHORIZED }, 403);
    } catch (error) {
      console.error('Error in courseGate:', error);
      return c.json(
        { success: false, error: 'Failed to verify course access', code: 'COURSE_ACCESS_CHECK_FAILED' },
        500
      );
    }
  };
};

/** The write gate, named for its call sites: creating or changing course content. */
export const courseContentWriteMiddleware = courseGate(COURSE_GATE.WRITE);

/** The administration gate: composing the course team. */
export const courseAdministerMiddleware = courseGate(COURSE_GATE.ADMINISTER);
