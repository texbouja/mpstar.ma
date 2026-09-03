import { Hono } from '@api/utils/hono';
import { academicTermRouter } from './academic-term';
import { assessmentLedgerRouter } from './assessment';
import { coefficientGridRouter } from './coefficient-grid';
import { subjectRouter } from './subject';

/**
 * The literal segments are registered before the ledger: it carries `PUT
 * /:assessmentId`, which would otherwise match their sub-paths first and refuse
 * them as a malformed uuid.
 */
export const assessmentRouter = new Hono()
  .route('/terms', academicTermRouter)
  .route('/subjects', subjectRouter)
  .route('/grids', coefficientGridRouter)
  .route('/', assessmentLedgerRouter);
