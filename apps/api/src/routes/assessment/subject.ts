import { ZCreateSubject, ZReorderSubjects, ZSubjectParam, ZUpdateSubject } from '@cio/utils/validation/assessment';
import {
  createSubjectService,
  deleteSubjectService,
  listSubjectsService,
  reorderSubjectsService,
  updateSubjectService
} from '@api/services/assessment';

import { CAPABILITY } from '@cio/utils/constants';
import { Hono } from '@api/utils/hono';
import { authMiddleware } from '@api/middlewares/auth';
import { handleError } from '@api/utils/errors';
import { orgCapabilityMiddleware } from '@api/middlewares/org-capability';
import { zValidator } from '@hono/zod-validator';

/**
 * The subjects an organization teaches.
 *
 * Writing is `assessment:plan` (ADMIN, STAFF), like the terms: naming the
 * subjects is the same September act as cutting the year. Reading is open to
 * whoever reads the ledger — a TUTOR reporting marks needs to say which subject
 * an assessment belongs to.
 */
export const subjectRouter = new Hono()
  .get(
    '/',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_AGGREGATE, CAPABILITY.ASSESSMENT_RESULT_WRITE),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const subjects = await listSubjectsService(orgId);

        return c.json({ success: true, data: subjects }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to list subjects');
      }
    }
  )

  .post(
    '/',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_PLAN),
    zValidator('json', ZCreateSubject),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const data = c.req.valid('json');
        const subject = await createSubjectService(orgId, data);

        return c.json({ success: true, data: subject }, 201);
      } catch (error) {
        return handleError(c, error, 'Failed to create the subject');
      }
    }
  )

  /** Registered before `/:subjectId` so the literal segment wins the match. */
  .post(
    '/reorder',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_PLAN),
    zValidator('json', ZReorderSubjects),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const data = c.req.valid('json');
        const subjects = await reorderSubjectsService(orgId, data);

        return c.json({ success: true, data: subjects }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to reorder the subjects');
      }
    }
  )

  .put(
    '/:subjectId',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_PLAN),
    zValidator('param', ZSubjectParam),
    zValidator('json', ZUpdateSubject),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { subjectId } = c.req.valid('param');
        const data = c.req.valid('json');
        const subject = await updateSubjectService(subjectId, orgId, data);

        return c.json({ success: true, data: subject }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to update the subject');
      }
    }
  )

  .delete(
    '/:subjectId',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_PLAN),
    zValidator('param', ZSubjectParam),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { subjectId } = c.req.valid('param');
        const subject = await deleteSubjectService(subjectId, orgId);

        return c.json({ success: true, data: subject }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to delete the subject');
      }
    }
  );
