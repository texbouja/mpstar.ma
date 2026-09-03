import { Hono } from '@api/utils/hono';
import { classRouter } from './class';
import { cohortRouter as cohortLedgerRouter } from './cohort';

/**
 * `/classes` is registered before the cohort routes: the latter carry
 * `GET /:cohortId`, which would otherwise match it first and refuse it as a
 * malformed uuid.
 */
export const cohortRouter = new Hono().route('/classes', classRouter).route('/', cohortLedgerRouter);
