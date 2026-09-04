import {
  ZAssessmentMessageParam,
  ZAssessmentParam,
  ZBulletinQuery,
  ZCreateAssessment,
  ZPostAssessmentMessage,
  ZReportResults,
  ZUpdateAssessment
} from '@cio/utils/validation/assessment';
import {
  type LedgerViewer,
  createAssessmentService,
  deleteAssessmentMessageService,
  deleteAssessmentService,
  getAssessmentLedgerService,
  getBulletinService,
  listAssessmentRosterService,
  listAssessmentMessagesService,
  listReadableClassesService,
  listAssessmentResultsService,
  listAssessmentsService,
  postAssessmentMessageService,
  reportAssessmentResultsService,
  updateAssessmentService
} from '@api/services/assessment';

import type { Context } from 'hono';

import { CAPABILITY } from '@cio/utils/constants';
import { Hono } from '@api/utils/hono';
import { authMiddleware } from '@api/middlewares/auth';
import { handleError } from '@api/utils/errors';
import { orgCapabilityMiddleware } from '@api/middlewares/org-capability';
import { zValidator } from '@hono/zod-validator';

/**
 * The grading ledger ("registre de notation"). Every route is org-scoped through
 * the `cio-org-id` header and guarded by a capability, not a named role:
 *
 *   - planning an assessment            → assessment:plan   (ADMIN, STAFF)
 *   - deleting one, marks and all       → assessment:delete (ADMIN)
 *   - reporting a batch of marks        → assessment:result:write (ADMIN, STAFF)
 *   - reading the ledger                → assessment:read   (ADMIN, STAFF, TUTOR)
 *
 * **The TUTOR reads and does not write** (invariant 4, revised on 4 September
 * 2026): under anonymity the copies are shuffled, so the correcteur cannot know
 * whose paper he is marking — the service saisit, in both schemes. What he reads
 * is cut to the classes `class_teacher` gives him, and that portée is applied in
 * the service, never here: a capability cannot express it.
 */

/** The session as the read services need it: who, and with which role in this org. */
function toViewer(c: Context): LedgerViewer {
  const user = c.get('user')!;
  const orgId = c.req.header('cio-org-id')!;
  const orgRoles = (c.get('orgRoles') as Record<string, number> | undefined) ?? {};

  return { profileId: user.id, roleId: orgRoles[orgId] };
}
export const assessmentLedgerRouter = new Hono()
  .get('/', authMiddleware, orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_READ), async (c) => {
    try {
      const orgId = c.req.header('cio-org-id')!;
      const assessments = await listAssessmentsService(orgId, toViewer(c));

      return c.json({ success: true, data: assessments }, 200);
    } catch (error) {
      return handleError(c, error, 'Failed to list assessments');
    }
  })

  .get('/ledger', authMiddleware, orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_READ), async (c) => {
    try {
      const orgId = c.req.header('cio-org-id')!;
      const ledger = await getAssessmentLedgerService(orgId, toViewer(c));

      return c.json({ success: true, data: ledger }, 200);
    } catch (error) {
      return handleError(c, error, 'Failed to load the assessment ledger');
    }
  })

  /**
   * The classes this reader may draw the ledger on — every class of the
   * organization for the scolarité, his own for a teacher.
   *
   * Declared before the parameterised routes, and read by every screen that
   * filters by class: offering a class the bulletin would answer 404 on is
   * worse than offering fewer.
   */
  .get('/classes', authMiddleware, orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_READ), async (c) => {
    try {
      const orgId = c.req.header('cio-org-id')!;
      const classes = await listReadableClassesService(orgId, toViewer(c));

      return c.json({ success: true, data: classes }, 200);
    } catch (error) {
      return handleError(c, error, 'Failed to list the classes of the ledger');
    }
  })

  /**
   * The three readings at once — per paper, per subject, and general when a grid
   * is named. One route rather than three: they are read together on one screen,
   * and splitting them would make the term and class filters travel three times.
   */
  .get(
    '/bulletin',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_READ),
    zValidator('query', ZBulletinQuery),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const query = c.req.valid('query');
        const bulletin = await getBulletinService(orgId, query, toViewer(c));

        return c.json({ success: true, data: bulletin }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to load the bulletin reading');
      }
    }
  )

  .post(
    '/',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_PLAN),
    zValidator('json', ZCreateAssessment),
    async (c) => {
      try {
        const user = c.get('user')!;
        const orgId = c.req.header('cio-org-id')!;
        const data = c.req.valid('json');
        const assessment = await createAssessmentService(orgId, user.id, data);

        return c.json({ success: true, data: assessment }, 201);
      } catch (error) {
        return handleError(c, error, 'Failed to create assessment');
      }
    }
  )

  .put(
    '/:assessmentId',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_PLAN),
    zValidator('param', ZAssessmentParam),
    zValidator('json', ZUpdateAssessment),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { assessmentId } = c.req.valid('param');
        const data = c.req.valid('json');
        const assessment = await updateAssessmentService(assessmentId, orgId, data);

        return c.json({ success: true, data: assessment }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to update assessment');
      }
    }
  )

  /**
   * Deleting is not planning: the marks cascade with the paper, so this route
   * asks for `assessment:delete`, which only an ADMIN holds. A STAFF who
   * planned the paper can still correct it through the PUT above.
   */
  .delete(
    '/:assessmentId',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_DELETE),
    zValidator('param', ZAssessmentParam),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { assessmentId } = c.req.valid('param');
        const assessment = await deleteAssessmentService(assessmentId, orgId);

        return c.json({ success: true, data: assessment }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to delete assessment');
      }
    }
  )

  /** The students of the classes this paper targets — what the grid opens on. */
  .get(
    '/:assessmentId/roster',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_READ),
    zValidator('param', ZAssessmentParam),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { assessmentId } = c.req.valid('param');
        const roster = await listAssessmentRosterService(assessmentId, orgId, toViewer(c));

        return c.json({ success: true, data: roster }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to load the class roster');
      }
    }
  )

  .get(
    '/:assessmentId/results',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_READ),
    zValidator('param', ZAssessmentParam),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { assessmentId } = c.req.valid('param');
        const results = await listAssessmentResultsService(assessmentId, orgId, toViewer(c));

        return c.json({ success: true, data: results }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to list assessment results');
      }
    }
  )

  .post(
    '/:assessmentId/results',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_RESULT_WRITE),
    zValidator('param', ZAssessmentParam),
    zValidator('json', ZReportResults),
    async (c) => {
      try {
        const user = c.get('user')!;
        const orgId = c.req.header('cio-org-id')!;
        const { assessmentId } = c.req.valid('param');
        const data = c.req.valid('json');
        const results = await reportAssessmentResultsService(assessmentId, orgId, user.id, data);

        return c.json({ success: true, data: results }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to report assessment results');
      }
    }
  )

  /**
   * The thread carried by a paper. A teacher who sees an error writes here — he
   * does not correct the mark — and the scolarité reads it on the paper it
   * concerns. Reading and writing ask for `assessment:read` plus the same
   * portée as the marks: a paper outside his classes is a 404 here too.
   */
  .get(
    '/:assessmentId/messages',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_READ),
    zValidator('param', ZAssessmentParam),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { assessmentId } = c.req.valid('param');
        const messages = await listAssessmentMessagesService(assessmentId, orgId, toViewer(c));

        return c.json({ success: true, data: messages }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to list the messages of this assessment');
      }
    }
  )

  .post(
    '/:assessmentId/messages',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_READ),
    zValidator('param', ZAssessmentParam),
    zValidator('json', ZPostAssessmentMessage),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { assessmentId } = c.req.valid('param');
        const data = c.req.valid('json');
        const messages = await postAssessmentMessageService(assessmentId, orgId, toViewer(c), data);

        return c.json({ success: true, data: messages }, 201);
      } catch (error) {
        return handleError(c, error, 'Failed to post the message');
      }
    }
  )

  .delete(
    '/:assessmentId/messages/:messageId',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_READ),
    zValidator('param', ZAssessmentMessageParam),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { assessmentId, messageId } = c.req.valid('param');
        const messages = await deleteAssessmentMessageService(assessmentId, orgId, toViewer(c), messageId);

        return c.json({ success: true, data: messages }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to delete the message');
      }
    }
  );
