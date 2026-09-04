import * as z from 'zod';

import {
  addClassStudentsService,
  assignClassTeacherService,
  getClassService,
  listClassTeachersService,
  listClassesService,
  listTeachingProfilesService,
  removeClassStudentService,
  removeClassTeacherService
} from '@api/services/cohort/class';

import { CAPABILITY } from '@cio/utils/constants';
import { Hono } from '@api/utils/hono';
import { ZAddClassStudents, ZAssignClassTeacher } from '@cio/utils/validation/cohort';
import { authMiddleware } from '@api/middlewares/auth';
import { handleError } from '@api/utils/errors';
import { orgCapabilityMiddleware } from '@api/middlewares/org-capability';
import { zValidator } from '@hono/zod-validator';

const ZClassParam = z.object({ cohortId: z.string().uuid() });
const ZClassStudentParam = z.object({ cohortId: z.string().uuid(), profileId: z.string().uuid() });
const ZClassTeacherParam = z.object({ cohortId: z.string().uuid(), assignmentId: z.string().uuid() });

/**
 * The classes of the organization — a cohort **bearing a niveau**, never a
 * cohort in general.
 *
 * The capability is `class:manage` (ADMIN, STAFF). It opens a class, reads it
 * and composes its list of students; it does not create or delete one, and does
 * not touch its courses, its newsfeed or its goals — those remain with the
 * teaching team, on the cohort routes.
 *
 * **Staffing is a second capability**, `class:teacher:assign`, held by the same
 * pair: naming who teaches decides what that teacher will be allowed to read of
 * the grading ledger, which seating a student never does. Reading the staffing
 * rides with `class:manage`, since it is part of reading the class.
 */
export const classRouter = new Hono()
  .get('/', authMiddleware, orgCapabilityMiddleware(CAPABILITY.CLASS_MANAGE), async (c) => {
    try {
      const orgId = c.req.header('cio-org-id')!;
      const classes = await listClassesService(orgId);

      return c.json({ success: true, data: classes }, 200);
    } catch (error) {
      return handleError(c, error, 'Failed to list the classes');
    }
  })

  /**
   * The people who may be seated in front of a class — the ADMIN and TUTOR
   * members of the organization.
   *
   * **Declared before `/:cohortId`, and it has to be**: Hono matches in
   * registration order, so the parameterised route would swallow the literal
   * segment and refuse it as a malformed uuid. The same composition already
   * bit the assessment router.
   */
  .get('/teaching-team', authMiddleware, orgCapabilityMiddleware(CAPABILITY.CLASS_TEACHER_ASSIGN), async (c) => {
    try {
      const orgId = c.req.header('cio-org-id')!;
      const team = await listTeachingProfilesService(orgId);

      return c.json({ success: true, data: team }, 200);
    } catch (error) {
      return handleError(c, error, 'Failed to list the teaching team');
    }
  })

  .get(
    '/:cohortId',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.CLASS_MANAGE),
    zValidator('param', ZClassParam),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { cohortId } = c.req.valid('param');
        const found = await getClassService(cohortId, orgId);

        return c.json({ success: true, data: found }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to load the class');
      }
    }
  )

  .post(
    '/:cohortId/students',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.CLASS_MANAGE),
    zValidator('param', ZClassParam),
    zValidator('json', ZAddClassStudents),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { cohortId } = c.req.valid('param');
        const { profileIds } = c.req.valid('json');
        const updated = await addClassStudentsService(cohortId, orgId, profileIds);

        return c.json({ success: true, data: updated }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to seat the students in this class');
      }
    }
  )

  .delete(
    '/:cohortId/students/:profileId',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.CLASS_MANAGE),
    zValidator('param', ZClassStudentParam),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { cohortId, profileId } = c.req.valid('param');
        const updated = await removeClassStudentService(cohortId, orgId, profileId);

        return c.json({ success: true, data: updated }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to remove the student from this class');
      }
    }
  )

  .get(
    '/:cohortId/teachers',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.CLASS_MANAGE),
    zValidator('param', ZClassParam),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { cohortId } = c.req.valid('param');
        const teachers = await listClassTeachersService(cohortId, orgId);

        return c.json({ success: true, data: teachers }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to list the teachers of this class');
      }
    }
  )

  .post(
    '/:cohortId/teachers',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.CLASS_TEACHER_ASSIGN),
    zValidator('param', ZClassParam),
    zValidator('json', ZAssignClassTeacher),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { cohortId } = c.req.valid('param');
        const data = c.req.valid('json');
        const teachers = await assignClassTeacherService(cohortId, orgId, data);

        return c.json({ success: true, data: teachers }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to assign the teacher to this class');
      }
    }
  )

  .delete(
    '/:cohortId/teachers/:assignmentId',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.CLASS_TEACHER_ASSIGN),
    zValidator('param', ZClassTeacherParam),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { cohortId, assignmentId } = c.req.valid('param');
        const teachers = await removeClassTeacherService(cohortId, orgId, assignmentId);

        return c.json({ success: true, data: teachers }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to remove the teacher from this class');
      }
    }
  );
