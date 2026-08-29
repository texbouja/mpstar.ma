import {
  ZExamPaperCreate,
  ZExamPaperImport,
  ZExamPaperListQuery,
  ZExamPaperParam,
  ZExamPaperResourceMarkdown,
  ZExamPaperResourceParam,
  ZExamPaperResourceUpsert,
  ZExamPaperUpdate
} from '@cio/utils/validation/exam-paper';
import {
  createExamPaperService,
  deleteExamPaperResourceService,
  deleteExamPaperService,
  getExamPaperService,
  listExamPapersService,
  updateExamPaperService,
  upsertExamPaperResourceService
} from '@api/services/exam-paper';

import { importExamPaperArchiveService } from '@api/services/exam-paper/archive';
import { importExamPaperService } from '@api/services/exam-paper/import';
import { saveExamPaperResourceMarkdownService } from '@api/services/exam-paper/markdown';

import { Hono } from '@api/utils/hono';
import { authMiddleware } from '@api/middlewares/auth';
import { AppError, ErrorCodes, handleError } from '@api/utils/errors';
import { orgTeamMemberMiddleware } from '@api/middlewares/org-team-member';
import { zValidator } from '@hono/zod-validator';

/**
 * Admin surface for the exam-paper library. Every route is restricted to org team
 * members (admins and tutors) — tutors publish papers the same way they publish
 * course content.
 *
 * The anonymous read surface lives in `routes/org-site/public-exam-paper.ts`.
 */
export const examPaperRouter = new Hono()
  .get('/', authMiddleware, orgTeamMemberMiddleware, zValidator('query', ZExamPaperListQuery), async (c) => {
    try {
      const orgId = c.req.header('cio-org-id')!;
      const query = c.req.valid('query');
      const result = await listExamPapersService(orgId, query, { includeUnpublished: true });

      return c.json({ success: true, data: result }, 200);
    } catch (error) {
      return handleError(c, error, 'Failed to list exam papers');
    }
  })

  /**
   * Ingests an azprose bundle. Idempotent on the taxonomy-derived slug, so
   * re-importing a corrected export updates the paper instead of duplicating it.
   */
  .post('/import', authMiddleware, orgTeamMemberMiddleware, zValidator('json', ZExamPaperImport), async (c) => {
    try {
      const user = c.get('user')!;
      const orgId = c.req.header('cio-org-id')!;
      const bundle = c.req.valid('json');
      const result = await importExamPaperService(orgId, user.id, bundle);

      return c.json({ success: true, data: result }, result.created ? 201 : 200);
    } catch (error) {
      return handleError(c, error, 'Failed to import exam paper');
    }
  })

  .post('/import/archive', authMiddleware, orgTeamMemberMiddleware, async (c) => {
    try {
      const user = c.get('user')!;
      const orgId = c.req.header('cio-org-id')!;
      const body = await c.req.parseBody();
      const archive = body.archive;

      if (!archive || !(archive instanceof File)) {
        throw new AppError('No archive provided', ErrorCodes.VALIDATION_ERROR, 400);
      }

      const result = await importExamPaperArchiveService(orgId, user.id, archive);

      return c.json({ success: true, data: result }, result.created ? 201 : 200);
    } catch (error) {
      return handleError(c, error, 'Failed to import exam paper archive');
    }
  })

  .post('/', authMiddleware, orgTeamMemberMiddleware, zValidator('json', ZExamPaperCreate), async (c) => {
    try {
      const user = c.get('user')!;
      const orgId = c.req.header('cio-org-id')!;
      const data = c.req.valid('json');
      const paper = await createExamPaperService(orgId, user.id, data);

      return c.json({ success: true, data: paper }, 201);
    } catch (error) {
      return handleError(c, error, 'Failed to create exam paper');
    }
  })

  .get('/:examPaperId', authMiddleware, orgTeamMemberMiddleware, zValidator('param', ZExamPaperParam), async (c) => {
    try {
      const orgId = c.req.header('cio-org-id')!;
      const { examPaperId } = c.req.valid('param');
      const paper = await getExamPaperService(examPaperId, orgId);

      return c.json({ success: true, data: paper }, 200);
    } catch (error) {
      return handleError(c, error, 'Failed to get exam paper');
    }
  })

  .put(
    '/:examPaperId',
    authMiddleware,
    orgTeamMemberMiddleware,
    zValidator('param', ZExamPaperParam),
    zValidator('json', ZExamPaperUpdate),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { examPaperId } = c.req.valid('param');
        const data = c.req.valid('json');
        const paper = await updateExamPaperService(examPaperId, orgId, data);

        return c.json({ success: true, data: paper }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to update exam paper');
      }
    }
  )

  .delete('/:examPaperId', authMiddleware, orgTeamMemberMiddleware, zValidator('param', ZExamPaperParam), async (c) => {
    try {
      const orgId = c.req.header('cio-org-id')!;
      const { examPaperId } = c.req.valid('param');
      const paper = await deleteExamPaperService(examPaperId, orgId);

      return c.json({ success: true, data: paper }, 200);
    } catch (error) {
      return handleError(c, error, 'Failed to delete exam paper');
    }
  })

  .put(
    '/:examPaperId/resource',
    authMiddleware,
    orgTeamMemberMiddleware,
    zValidator('param', ZExamPaperParam),
    zValidator('json', ZExamPaperResourceUpsert),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { examPaperId } = c.req.valid('param');
        const data = c.req.valid('json');
        const resource = await upsertExamPaperResourceService(examPaperId, orgId, data);

        return c.json({ success: true, data: resource }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to save exam paper resource');
      }
    }
  )

  /**
   * Rewrites a resource from markdown, composing its mathematics on the way in.
   * This is what the dashboard editor saves through: `PUT /resource` above
   * stores markup as given, and `POST /import` finds its paper by a slug derived
   * from the taxonomy rather than by id.
   */
  .put(
    '/:examPaperId/resource/:kind/markdown',
    authMiddleware,
    orgTeamMemberMiddleware,
    zValidator('param', ZExamPaperResourceParam),
    zValidator('json', ZExamPaperResourceMarkdown),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { examPaperId, kind } = c.req.valid('param');
        const data = c.req.valid('json');
        const resource = await saveExamPaperResourceMarkdownService(examPaperId, orgId, kind, data);

        return c.json({ success: true, data: resource }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to save exam paper resource');
      }
    }
  )

  .delete(
    '/:examPaperId/resource/:kind',
    authMiddleware,
    orgTeamMemberMiddleware,
    zValidator('param', ZExamPaperResourceParam),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { examPaperId, kind } = c.req.valid('param');
        const resource = await deleteExamPaperResourceService(examPaperId, orgId, kind);

        return c.json({ success: true, data: resource }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to delete exam paper resource');
      }
    }
  );
