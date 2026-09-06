import {
  ZCreateSeance,
  ZCreateSeanceRule,
  ZCreateSeanceAttachment,
  ZSeanceAttachmentParam,
  ZSeanceParam,
  ZSeanceRuleParam,
  ZSeanceScope,
  ZTimetableQuery,
  ZUpdateSeance,
  ZUpdateSeanceRule
} from '@cio/utils/validation/timetable';
import {
  type TimetableViewer,
  createSeanceAttachmentService,
  createSeanceRuleService,
  createSeanceService,
  deleteSeanceAttachmentService,
  deleteSeanceRuleService,
  deleteSeanceService,
  listSeanceAttachmentsService,
  listSeanceRulesService,
  listTimetableService,
  updateSeanceRuleService,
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
import * as z from 'zod';

/** A rule listing may be narrowed to one class, and to nothing else. */
const ZSeanceRuleQuery = z.object({ cohortId: z.string().uuid().optional() });

/**
 * The timetable — a rule that generates, and the séances it produced
 * (prd/scolarite/classes-seances-assiduite.md § 5.1, révisé le 4 septembre
 * 2026). Every hour travels as wall-clock text: no field here carries an offset.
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
   * The recurring slots. Declared before `/:seanceId`, since Hono matches in
   * registration order and the parameterised route would otherwise swallow the
   * literal segment.
   */
  .get(
    '/rules',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.TIMETABLE_WRITE),
    zValidator('query', ZSeanceRuleQuery),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { cohortId } = c.req.valid('query');
        const rules = await listSeanceRulesService(orgId, cohortId);

        return c.json({ success: true, data: rules }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to list the recurring slots');
      }
    }
  )

  /** Creating a rule writes its séances at once, and answers how many. */
  .post(
    '/rules',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.TIMETABLE_WRITE),
    zValidator('json', ZCreateSeanceRule),
    async (c) => {
      try {
        const user = c.get('user')!;
        const orgId = c.req.header('cio-org-id')!;
        const data = c.req.valid('json');
        const result = await createSeanceRuleService(orgId, user.id, data);

        return c.json({ success: true, data: result }, 201);
      } catch (error) {
        return handleError(c, error, 'Failed to create the recurring slot');
      }
    }
  )

  .put(
    '/rules/:ruleId',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.TIMETABLE_WRITE),
    zValidator('param', ZSeanceRuleParam),
    zValidator('json', ZUpdateSeanceRule),
    async (c) => {
      try {
        const user = c.get('user')!;
        const orgId = c.req.header('cio-org-id')!;
        const { ruleId } = c.req.valid('param');
        const data = c.req.valid('json');
        const result = await updateSeanceRuleService(ruleId, orgId, user.id, data);

        return c.json({ success: true, data: result }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to update the recurring slot');
      }
    }
  )

  .delete(
    '/rules/:ruleId',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.TIMETABLE_WRITE),
    zValidator('param', ZSeanceRuleParam),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { ruleId } = c.req.valid('param');
        const result = await deleteSeanceRuleService(ruleId, orgId);

        return c.json({ success: true, data: result }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to delete the recurring slot');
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

  /**
   * GET /timetable/:seanceId/attachments
   *
   * Lire ne demande pas la capacité d'écrire l'emploi du temps : l'élève de la
   * classe lit ce qui lui est destiné, et si la séance vise un groupe, seuls
   * ses membres. La portée se joue dans le service.
   */
  .get('/:seanceId/attachments', authMiddleware, orgMemberMiddleware, zValidator('param', ZSeanceParam), async (c) => {
    try {
      const orgId = c.req.header('cio-org-id')!;
      const { seanceId } = c.req.valid('param');
      const viewer = toViewer(c);
      const rows = await listSeanceAttachmentsService(seanceId, orgId, viewer);

      return c.json({ success: true, data: rows }, 200);
    } catch (error) {
      return handleError(c, error, 'Failed to list what is attached');
    }
  })

  /**
   * POST /timetable/:seanceId/attachments
   *
   * Déposer est le geste du professeur de l'heure, et de la scolarité — d'où
   * `orgMemberMiddleware` et non la capacité d'écriture : c'est le service qui
   * vérifie que la séance est bien la sienne.
   */
  .post(
    '/:seanceId/attachments',
    authMiddleware,
    orgMemberMiddleware,
    zValidator('param', ZSeanceParam),
    zValidator('json', ZCreateSeanceAttachment),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { seanceId } = c.req.valid('param');
        const data = c.req.valid('json');
        const viewer = toViewer(c);
        const created = await createSeanceAttachmentService(seanceId, orgId, viewer, data);

        return c.json({ success: true, data: created }, 201);
      } catch (error) {
        return handleError(c, error, 'Failed to attach this to the séance');
      }
    }
  )

  .delete(
    '/:seanceId/attachments/:attachmentId',
    authMiddleware,
    orgMemberMiddleware,
    zValidator('param', ZSeanceAttachmentParam),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { seanceId, attachmentId } = c.req.valid('param');
        const viewer = toViewer(c);
        const result = await deleteSeanceAttachmentService(seanceId, attachmentId, orgId, viewer);

        return c.json({ success: true, data: result }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to remove this attachment');
      }
    }
  )

  /**
   * Cancelling asks what it applies to — « cette séance » ou « toute la série ».
   * The only interface question recurrence adds, and it is never guessed: the
   * scope travels in the query string rather than being inferred from the row.
   */
  .delete(
    '/:seanceId',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.TIMETABLE_WRITE),
    zValidator('param', ZSeanceParam),
    zValidator('query', ZSeanceScope),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { seanceId } = c.req.valid('param');
        const { scope } = c.req.valid('query');
        const result = await deleteSeanceService(seanceId, orgId, scope);

        return c.json({ success: true, data: result }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to delete the séance');
      }
    }
  );
