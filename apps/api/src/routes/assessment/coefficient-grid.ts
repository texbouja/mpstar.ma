import {
  ZCoefficientGridParam,
  ZCreateCoefficientGrid,
  ZSetCoefficientGridEntries,
  ZUpdateCoefficientGrid
} from '@cio/utils/validation/assessment';
import {
  createCoefficientGridService,
  deleteCoefficientGridService,
  duplicateCoefficientGridService,
  listCoefficientGridsService,
  setCoefficientGridEntriesService,
  updateCoefficientGridService
} from '@api/services/assessment';

import { CAPABILITY } from '@cio/utils/constants';
import { Hono } from '@api/utils/hono';
import { authMiddleware } from '@api/middlewares/auth';
import { handleError } from '@api/utils/errors';
import { orgCapabilityMiddleware } from '@api/middlewares/org-capability';
import { zValidator } from '@hono/zod-validator';

/**
 * The coefficient grids — the weights a general average is read through.
 *
 * Written under `assessment:plan` (ADMIN, STAFF): a grid is an aggregation
 * parameter, not a world of its own, so no new capability. Said here because the
 * capability matrix would otherwise look incomplete.
 */
export const coefficientGridRouter = new Hono()
  .get(
    '/',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_AGGREGATE, CAPABILITY.ASSESSMENT_RESULT_WRITE),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const grids = await listCoefficientGridsService(orgId);

        return c.json({ success: true, data: grids }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to list the coefficient grids');
      }
    }
  )

  .post(
    '/',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_PLAN),
    zValidator('json', ZCreateCoefficientGrid),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const data = c.req.valid('json');
        const grid = await createCoefficientGridService(orgId, data);

        return c.json({ success: true, data: grid }, 201);
      } catch (error) {
        return handleError(c, error, 'Failed to create the coefficient grid');
      }
    }
  )

  .post(
    '/:gridId/duplicate',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_PLAN),
    zValidator('param', ZCoefficientGridParam),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { gridId } = c.req.valid('param');
        const grid = await duplicateCoefficientGridService(gridId, orgId);

        return c.json({ success: true, data: grid }, 201);
      } catch (error) {
        return handleError(c, error, 'Failed to duplicate the coefficient grid');
      }
    }
  )

  .put(
    '/:gridId',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_PLAN),
    zValidator('param', ZCoefficientGridParam),
    zValidator('json', ZUpdateCoefficientGrid),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { gridId } = c.req.valid('param');
        const data = c.req.valid('json');
        const grid = await updateCoefficientGridService(gridId, orgId, data);

        return c.json({ success: true, data: grid }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to update the coefficient grid');
      }
    }
  )

  .put(
    '/:gridId/entries',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_PLAN),
    zValidator('param', ZCoefficientGridParam),
    zValidator('json', ZSetCoefficientGridEntries),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { gridId } = c.req.valid('param');
        const data = c.req.valid('json');
        const grid = await setCoefficientGridEntriesService(gridId, orgId, data);

        return c.json({ success: true, data: grid }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to save the coefficient grid');
      }
    }
  )

  .delete(
    '/:gridId',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_PLAN),
    zValidator('param', ZCoefficientGridParam),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { gridId } = c.req.valid('param');
        const grid = await deleteCoefficientGridService(gridId, orgId);

        return c.json({ success: true, data: grid }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to delete the coefficient grid');
      }
    }
  );
