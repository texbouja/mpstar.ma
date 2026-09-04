import {
  ZCreateSeance,
  ZDuplicateWeek,
  ZSeanceParam,
  ZTimetableQuery,
  ZUpdateSeance
} from '@cio/utils/validation/timetable';
import {
  type TimetableViewer,
  createSeanceService,
  deleteSeanceService,
  duplicateWeekService,
  listTimetableService,
  updateSeanceService
} from '@api/services/timetable';

import { CAPABILITY } from '@cio/utils/constants';
import type { Context } from 'hono';
import { Hono } from '@api/utils/hono';
import { authMiddleware } from '@api/middlewares/auth';
import { handleError } from '@api/utils/errors';
import { orgCapabilityMiddleware } from '@api/middlewares/org-capability';
import { orgMemberMiddleware } from '@api/middlewares/org-member';
import { zValidator } from '@hono/zod-validator';

/**
 * The timetable — concrete séances, never a recurrence rule (model A,
 * prd/scolarite/classes-seances-assiduite.md § 5.1).
 *
 * Writing asks for `timetable:write` (ADMIN, STAFF): the emploi du temps is the
 * scolarité's instrument. **Reading asks for no capability** — only for
 * membership of the organization — because a teacher must see his hours and a
 * member those of his class. What each of them sees is cut in the service.
 */
function toViewer(c: Context): TimetableViewer {
  const user = c.get('user')!;
  const orgId = c.req.header('cio-org-id')!;
  const orgRoles = (c.get('orgRoles') as Record<string, number> | undefined) ?? {};

  return { profileId: user.id, roleId: orgRoles[orgId] };
}

export const seanceRouter = new Hono()
  .get('/', authMiddleware, orgMemberMiddleware, zValidator('query', ZTimetableQuery), async (c) => {
    try {
      const orgId = c.req.header('cio-org-id')!;
      const query = c.req.valid('query');
      const seances = await listTimetableService(orgId, query, toViewer(c));

      return c.json({ success: true, data: seances }, 200);
    } catch (error) {
      return handleError(c, error, 'Failed to read the timetable');
    }
  })

  .post(
    '/',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.TIMETABLE_WRITE),
    zValidator('json', ZCreateSeance),
    async (c) => {
      try {
        const user = c.get('user')!;
        const orgId = c.req.header('cio-org-id')!;
        const data = c.req.valid('json');
        const seance = await createSeanceService(orgId, user.id, data);

        return c.json({ success: true, data: seance }, 201);
      } catch (error) {
        return handleError(c, error, 'Failed to create the séance');
      }
    }
  )

  /**
   * Duplicating a week writes lines and says how many. Declared before
   * `/:seanceId`, since Hono matches in registration order and the parameterised
   * route would otherwise swallow the literal segment.
   */
  .post(
    '/duplicate-week',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.TIMETABLE_WRITE),
    zValidator('json', ZDuplicateWeek),
    async (c) => {
      try {
        const user = c.get('user')!;
        const orgId = c.req.header('cio-org-id')!;
        const data = c.req.valid('json');
        const result = await duplicateWeekService(orgId, user.id, data);

        return c.json({ success: true, data: result }, 201);
      } catch (error) {
        return handleError(c, error, 'Failed to duplicate the week');
      }
    }
  )

  .put(
    '/:seanceId',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.TIMETABLE_WRITE),
    zValidator('param', ZSeanceParam),
    zValidator('json', ZUpdateSeance),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { seanceId } = c.req.valid('param');
        const data = c.req.valid('json');
        const seance = await updateSeanceService(seanceId, orgId, data);

        return c.json({ success: true, data: seance }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to update the séance');
      }
    }
  )

  .delete(
    '/:seanceId',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.TIMETABLE_WRITE),
    zValidator('param', ZSeanceParam),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { seanceId } = c.req.valid('param');
        const seance = await deleteSeanceService(seanceId, orgId);

        return c.json({ success: true, data: seance }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to delete the séance');
      }
    }
  );
