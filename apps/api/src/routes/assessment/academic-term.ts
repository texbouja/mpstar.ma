import { ZAcademicTermParam, ZCreateAcademicTerm, ZUpdateAcademicTerm } from '@cio/utils/validation/assessment';
import {
  createAcademicTermService,
  deleteAcademicTermService,
  getCurrentAcademicTermService,
  listAcademicTermsService,
  updateAcademicTermService
} from '@api/services/assessment';

import { CAPABILITY } from '@cio/utils/constants';
import { Hono } from '@api/utils/hono';
import { authMiddleware } from '@api/middlewares/auth';
import { handleError } from '@api/utils/errors';
import { orgCapabilityMiddleware } from '@api/middlewares/org-capability';
import { zValidator } from '@hono/zod-validator';

/**
 * The academic terms of an organization — the periods a bulletin is drawn on.
 *
 * Writing is `assessment:plan` (ADMIN, STAFF), the same pair that plans an
 * assessment: cutting the year into terms is the scolarité's September act.
 * Reading is open to whoever reads the ledger, because every other screen needs
 * the current term to bound itself.
 */
export const academicTermRouter = new Hono()
  /**
   * The list *and* the current term, in one payload.
   *
   * `currentTermId` is computed by the service and not re-derived per page: three
   * screens each doing their own "which period contains today" would eventually
   * disagree, and nothing would report the disagreement.
   */
  .get(
    '/',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_AGGREGATE, CAPABILITY.ASSESSMENT_RESULT_WRITE),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const terms = await listAcademicTermsService(orgId);
        const currentTerm = await getCurrentAcademicTermService(orgId);

        return c.json({ success: true, data: { terms, currentTermId: currentTerm?.id ?? null } }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to list academic terms');
      }
    }
  )

  .post(
    '/',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_PLAN),
    zValidator('json', ZCreateAcademicTerm),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const data = c.req.valid('json');
        const term = await createAcademicTermService(orgId, data);

        return c.json({ success: true, data: term }, 201);
      } catch (error) {
        return handleError(c, error, 'Failed to create the academic term');
      }
    }
  )

  .put(
    '/:termId',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_PLAN),
    zValidator('param', ZAcademicTermParam),
    zValidator('json', ZUpdateAcademicTerm),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { termId } = c.req.valid('param');
        const data = c.req.valid('json');
        const term = await updateAcademicTermService(termId, orgId, data);

        return c.json({ success: true, data: term }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to update the academic term');
      }
    }
  )

  .delete(
    '/:termId',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_PLAN),
    zValidator('param', ZAcademicTermParam),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { termId } = c.req.valid('param');
        const term = await deleteAcademicTermService(termId, orgId);

        return c.json({ success: true, data: term }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to delete the academic term');
      }
    }
  );
