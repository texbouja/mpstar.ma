import type { TExamPaperImport } from '@cio/utils/validation/exam-paper';

import { createExamPaperService, upsertExamPaperResourceService } from '@api/services/exam-paper';
import { getExamPaperBySlug } from '@cio/db/queries/exam-paper';
import { buildExamPaperSlug } from '@cio/utils/validation/exam-paper';
import { renderAcademicMarkdown } from '@api/services/render/academic-markdown';
import { updateExamPaperService } from '@api/services/exam-paper';
import type { TExamPaper } from '@cio/db/types';

export interface ExamPaperImportResult {
  paper: TExamPaper;
  created: boolean;
  /** Per-resource TeX that MathJax refused, so the operator can fix the source. */
  mathErrors: { kind: string; expressions: string[] }[];
}

/**
 * Ingests one azprose bundle.
 *
 * Idempotent by design: the slug derived from the taxonomy identifies the paper,
 * so re-importing a corrected export updates it in place instead of creating a
 * duplicate. That matters because fixing a typo in an énoncé is the common case,
 * not the exception.
 */
export async function importExamPaperService(
  organizationId: string,
  profileId: string,
  bundle: TExamPaperImport
): Promise<ExamPaperImportResult> {
  const slug = buildExamPaperSlug(bundle);
  const existing = await getExamPaperBySlug(organizationId, slug);

  const paper = existing
    ? await updateExamPaperService(existing.id, organizationId, {
        title: bundle.title,
        description: bundle.description,
        matiere: bundle.matiere,
        filiere: bundle.filiere,
        concours: bundle.concours,
        annee: bundle.annee,
        epreuve: bundle.epreuve,
        isPublished: bundle.isPublished
      })
    : await createExamPaperService(organizationId, profileId, { ...bundle, slug });

  const mathErrors: ExamPaperImportResult['mathErrors'] = [];

  for (const resource of bundle.resources) {
    const rendered = await renderAcademicMarkdown(resource.markdown, {
      packages: bundle.math.packages,
      preamble: bundle.math.preamble
    });

    if (rendered.mathErrors.length > 0) {
      mathErrors.push({ kind: resource.kind, expressions: rendered.mathErrors });
    }

    await upsertExamPaperResourceService(paper.id, organizationId, {
      kind: resource.kind,
      format: 'html',
      visibility: resource.visibility,
      isPublished: resource.isPublished,
      contentHtml: rendered.html,
      // Keeping the source is what makes a later re-render possible without
      // asking the author to export again — and the source alone is not enough:
      // without the preamble and packages it was composed with, every custom
      // macro comes back undefined.
      sourceMarkdown: resource.markdown,
      math: { packages: bundle.math.packages, preamble: bundle.math.preamble },
      mathErrors: rendered.mathErrors
    });
  }

  return { paper, created: !existing, mathErrors };
}
