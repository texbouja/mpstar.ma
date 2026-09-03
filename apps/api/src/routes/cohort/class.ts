import * as z from 'zod';

import {
  addClassStudentsService,
  getClassService,
  listClassesService,
  removeClassStudentService
} from '@api/services/cohort/class';

import { CAPABILITY } from '@cio/utils/constants';
import { Hono } from '@api/utils/hono';
import { ZAddClassStudents } from '@cio/utils/validation/cohort';
import { authMiddleware } from '@api/middlewares/auth';
import { handleError } from '@api/utils/errors';
import { orgCapabilityMiddleware } from '@api/middlewares/org-capability';
import { zValidator } from '@hono/zod-validator';

const ZClassParam = z.object({ cohortId: z.string().uuid() });
const ZClassStudentParam = z.object({ cohortId: z.string().uuid(), profileId: z.string().uuid() });

/**
 * The classes of the organization — a cohort **bearing a niveau**, never a
 * cohort in general.
 *
 * The capability is `class:manage` (ADMIN, STAFF). It opens a class, reads it
 * and composes its list of students; it does not create or delete one, does not
 * name who teaches it, and does not touch its courses, its newsfeed or its
 * goals — those remain with the teaching team, on the cohort routes.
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
  );
