import { Context, Next } from 'hono';

import { COURSE_GATE } from '@cio/utils/constants';
import { courseGate } from './course-gate';

/**
 * Middleware: the caller must be a team member (ADMIN or TUTOR) **of this
 * course** to write its content.
 *
 * An organization ADMIN no longer passes it. Only the content's author writes
 * the content — an admin reads the whole site and composes the course team
 * (`courseGate(COURSE_GATE.ADMINISTER)`), but does not edit a teacher's course.
 * See `prd/espace-de-cours/README.md` § Décision 3 and the access matrix in
 * `@cio/utils/constants/course-access`.
 *
 * Kept under its own name because thirty-odd routes mount it and the name says
 * exactly what it now checks. New write routes should mount
 * `courseGate(COURSE_GATE.WRITE)` directly.
 *
 * Requires authMiddleware to be applied first.
 */
export const courseTeamMemberMiddleware = async (c: Context, next: Next) => {
  return courseGate(COURSE_GATE.WRITE)(c, next);
};
