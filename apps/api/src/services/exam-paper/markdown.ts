import { AppError, ErrorCodes } from '@api/utils/errors';

import type { TExamPaperResource } from '@cio/db/types';
import type { TExamPaperResourceKind, TExamPaperResourceMarkdown } from '@cio/utils/validation/exam-paper';
import { getExamPaperById } from '@cio/db/queries/exam-paper';
import { renderAcademicMarkdown } from '@api/services/render/academic-markdown';
import { upsertExamPaperResourceService } from '@api/services/exam-paper';

/**
 * Rewrites one resource of a paper from markdown.
 *
 * Rendering happens here, on write, exactly as it does at import: the reader's
 * page ships no math library, so a statement edited in the dashboard has to be
 * typeset before it is stored. `PUT /resource` cannot do this — it takes markup
 * as given — and `POST /import` addresses papers by a slug derived from their
 * taxonomy, which is not the same thing as the paper being edited.
 */
export async function saveExamPaperResourceMarkdownService(
  examPaperId: string,
  organizationId: string,
  kind: TExamPaperResourceKind,
  data: TExamPaperResourceMarkdown
): Promise<TExamPaperResource> {
  const paper = await getExamPaperById(examPaperId);

  if (!paper || paper.organizationId !== organizationId) {
    throw new AppError('Exam paper not found', ErrorCodes.NOT_FOUND, 404);
  }

  const rendered = await renderAcademicMarkdown(data.markdown, data.math);

  // A formula MathJax could not parse must not lose the document: the rest is
  // stored, and the failures travel back on the resource so the editor can
  // point at them.
  return upsertExamPaperResourceService(examPaperId, organizationId, {
    kind,
    format: 'html',
    visibility: data.visibility,
    isPublished: data.isPublished,
    contentHtml: rendered.html,
    sourceMarkdown: data.markdown,
    math: data.math,
    mathErrors: rendered.mathErrors
  });
}
