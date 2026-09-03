import {
  ZAssessmentParam,
  ZCreateAssessment,
  ZReportResults,
  ZUpdateAssessment
} from '@cio/utils/validation/assessment';
import {
  createAssessmentService,
  getAssessmentLedgerService,
  listAssessmentResultsService,
  listAssessmentsService,
  reportAssessmentResultsService,
  updateAssessmentService
} from '@api/services/assessment';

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
 *   - reporting a batch of marks        → assessment:result:write (ADMIN, TUTOR)
 *   - reading the assessments / results → either of the two
 *
 * STAFF never reaches the report route — invariant #4, a mark is only ever
 * written by an ADMIN or a TUTOR.
 */
export const assessmentLedgerRouter = new Hono()
  .get(
    '/',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_AGGREGATE, CAPABILITY.ASSESSMENT_RESULT_WRITE),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const assessments = await listAssessmentsService(orgId);

        return c.json({ success: true, data: assessments }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to list assessments');
      }
    }
  )

  .get(
    '/ledger',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_AGGREGATE, CAPABILITY.ASSESSMENT_RESULT_WRITE),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const ledger = await getAssessmentLedgerService(orgId);

        return c.json({ success: true, data: ledger }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to load the assessment ledger');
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

  .get(
    '/:assessmentId/results',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_AGGREGATE, CAPABILITY.ASSESSMENT_RESULT_WRITE),
    zValidator('param', ZAssessmentParam),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { assessmentId } = c.req.valid('param');
        const results = await listAssessmentResultsService(assessmentId, orgId);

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
  );
