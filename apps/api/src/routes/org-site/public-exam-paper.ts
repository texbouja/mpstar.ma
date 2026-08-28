import * as z from 'zod';

import { ZExamPaperListQuery, ZExamPaperSlugParam } from '@cio/utils/validation/exam-paper';
import {
  getPublicExamPaperService,
  listExamPapersService,
  resolvePublicOrganizationId
} from '@api/services/exam-paper';

import { Hono } from '@api/utils/hono';
import { handleError } from '@api/utils/errors';
import { zValidator } from '@hono/zod-validator';

/**
 * Anonymous-safe routes backing the public "sujets de concours" library.
 *
 * No auth middleware: the catalogue is the public face of the prépa site. The
 * service still filters to published papers, and withholds any resource marked
 * `authenticated` unless a session is present — which is what a corrigé paywall
 * would switch on later.
 */
const ZPublicListQuery = ZExamPaperListQuery.extend({
  /** Only meaningful on a multi-tenant deployment; self-hosted resolves the sole org. */
  siteName: z.string().min(1).max(100).optional()
});

const ZPublicSlugQuery = z.object({
  siteName: z.string().min(1).max(100).optional()
});

export const publicExamPaperRouter = new Hono()
  .get('/', zValidator('query', ZPublicListQuery), async (c) => {
    try {
      const { siteName, ...query } = c.req.valid('query');
      const organizationId = await resolvePublicOrganizationId(siteName);
      const result = await listExamPapersService(organizationId, query, { includeUnpublished: false });

      return c.json({ success: true, data: result }, 200);
    } catch (error) {
      return handleError(c, error, 'Failed to list exam papers');
    }
  })

  .get('/:slug', zValidator('param', ZExamPaperSlugParam), zValidator('query', ZPublicSlugQuery), async (c) => {
    try {
      const { slug } = c.req.valid('param');
      const { siteName } = c.req.valid('query');
      const organizationId = await resolvePublicOrganizationId(siteName);
      // `user` is populated by upstream session handling when a cookie is present;
      // its absence simply means the visitor is anonymous, never an error here.
      const isAuthenticated = Boolean(c.get('user'));
      const paper = await getPublicExamPaperService(organizationId, slug, { isAuthenticated });

      return c.json({ success: true, data: paper }, 200);
    } catch (error) {
      return handleError(c, error, 'Failed to get exam paper');
    }
  });
