import { Hono } from '@api/utils/hono';
import { academicTermRouter } from './academic-term';
import { assessmentLedgerRouter } from './assessment';

/**
 * `/terms` is registered before the ledger: the ledger carries `PUT
 * /:assessmentId`, which would otherwise match `PUT /terms/...` first and refuse
 * it as a malformed uuid.
 */
export const assessmentRouter = new Hono().route('/terms', academicTermRouter).route('/', assessmentLedgerRouter);
