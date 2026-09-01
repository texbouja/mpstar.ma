import { Context, Next } from 'hono';

import { ErrorCodes } from '@api/utils/errors';
import { Capability, hasCapability } from '@cio/utils/constants';

/**
 * Middleware factory: checks that the authenticated user holds one of the given
 * capabilities in the organization, instead of comparing against a named
 * role. Built on the exact model of orgAdminMiddleware.
 * Reads the role from the Better Auth session (populated by the customSession
 * plugin), so no per-request DB query is performed.
 *
 * Pass a single capability for the common case, or several when a route is
 * reachable by more than one (e.g. a list a STAFF aggregates and a TUTOR reports
 * into): the check passes if the role holds any of them.
 *
 * Requires authMiddleware to be applied first.
 * Expects orgId in the 'cio-org-id' header.
 */
export const orgCapabilityMiddleware = (...capabilities: [Capability, ...Capability[]]) => {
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

      const allowed = capabilities.some((capability) => hasCapability(roleId, capability));

      if (!allowed) {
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
