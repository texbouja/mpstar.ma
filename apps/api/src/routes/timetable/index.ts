import { Hono } from '@api/utils/hono';
import { classGroupRouter } from './class-group';
import { seanceRouter } from './seance';

export * from './seance';
export * from './class-group';

/**
 * L'emploi du temps, monté sous une seule racine.
 *
 * Les groupes ne sont pas une famille à part : ils découpent les classes dont
 * les séances parlent, et `app.ts` ne monte qu'un segment par domaine.
 */
export const timetableRouter = new Hono().route('/groups', classGroupRouter).route('/', seanceRouter);
