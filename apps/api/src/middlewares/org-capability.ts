import { Context, Next } from 'hono';

import { ErrorCodes } from '@api/utils/errors';
import { Capability, hasCapability } from '@cio/utils/constants';

/**
 * Middleware factory: checks that the authenticated user holds a given
 * capability in the organization, instead of comparing against a named
 * role. Built on the exact model of orgAdminMiddleware.
 * Reads the role from the Better Auth session (populated by the customSession
 * plugin), so no per-request DB query is performed.
 *
 * Requires authMiddleware to be applied first.
 * Expects orgId in the 'cio-org-id' header.
 */
export const orgCapabilityMiddleware = (capability: Capability) => {
  return async (c: Context, next: Next) => {
    try {
      const user = c.get('user');
      if (!user) {
        return c.json(
          {
            success: false,
            error: 'Unauthorized',
            code: 'UNAUTHORIZED'
          },
          401
        );
      }

      const orgId = c.req.header('cio-org-id');
      if (!orgId) {
        return c.json(
          {
            success: false,
            error: 'Organization ID is required',
            code: 'ORG_ID_REQUIRED'
          },
          400
        );
      }

      const orgRoles = (c.get('orgRoles') as Record<string, number> | undefined) ?? {};
      const roleId = orgRoles[orgId];

      if (!hasCapability(roleId, capability)) {
        return c.json(
          {
            success: false,
            error: 'You do not have the required capability for this action',
            code: ErrorCodes.UNAUTHORIZED
          },
          403
        );
      }

      await next();
    } catch (error) {
      console.error('Error in orgCapabilityMiddleware:', error);
      return c.json(
        {
          success: false,
          error: 'Failed to verify organization capability',
          code: 'ORG_CAPABILITY_CHECK_FAILED'
        },
        500
      );
    }
  };
};
