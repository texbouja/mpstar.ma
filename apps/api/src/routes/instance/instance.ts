import { Hono } from '@api/utils/hono';
import { getInstanceCapabilities } from '@api/utils/instance-capabilities';
import { handleError } from '@api/utils/errors';

export const instanceRouter = new Hono()
  /**
   * GET /instance
   * What this deployment permits and has configured.
   *
   * Deliberately unauthenticated: the login page needs it before a session
   * exists — it decides whether to offer Google sign-in at all — and the
   * payload carries only booleans, never a credential.
   */
  .get('/', async (c) => {
    try {
      const capabilities = getInstanceCapabilities();

      return c.json({ success: true, data: capabilities });
    } catch (error) {
      return handleError(c, error, 'Failed to read instance capabilities');
    }
  });
