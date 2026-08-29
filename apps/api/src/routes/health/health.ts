import { canServeTraffic, getHealthReport } from '@api/services/health';
import { Hono } from '@api/utils/hono';
import { handleError } from '@api/utils/errors';

export const healthRouter = new Hono()
  /**
   * GET /health
   * Liveness and dependency report, for the proxy, Docker's healthcheck and
   * any external monitor. Deliberately unauthenticated: none of those callers
   * carries a session, and the payload says nothing a caller could not learn
   * by watching the service answer or not.
   */
  .get('/', async (c) => {
    try {
      const report = await getHealthReport();
      const httpStatus = canServeTraffic(report) ? 200 : 503;

      return c.json({ success: true, data: report }, httpStatus);
    } catch (error) {
      return handleError(c, error, 'Failed to read health');
    }
  });
