import { Hono } from '@api/utils/hono';
import { academicTermRouter } from './academic-term';
import { assessmentLedgerRouter } from './assessment';
import { subjectRouter } from './subject';

/**
 * `/terms` and `/subjects` are registered before the ledger: it carries `PUT
 * /:assessmentId`, which would otherwise match their sub-paths first and refuse
 * them as a malformed uuid.
 */
export const assessmentRouter = new Hono()
  .route('/terms', academicTermRouter)
  .route('/subjects', subjectRouter)
  .route('/', assessmentLedgerRouter);
