import { BaseApiWithErrors, apiClient, classroomio, getRequestBaseUrl } from '$lib/utils/services/api';
import type {
  CreateExamPaperRequest,
  DeleteExamPaperRequest,
  DeleteResourceRequest,
  ExamPaperArchiveReport,
  ExamPaperArchiveReportPayload,
  ExamPaperDetail,
  ExamPaperFacets,
  ExamPaperListItem,
  ExamPaperMutationFailure,
  GetExamPaperRequest,
  ListExamPapersRequest,
  SaveResourceMarkdownRequest,
  UpdateExamPaperRequest
} from '../utils/types';
import type {
  TExamPaperCreate,
  TExamPaperListQuery,
  TExamPaperResourceKind,
  TExamPaperResourceMarkdown,
  TExamPaperUpdate
} from '@cio/utils/validation/exam-paper';
import { ZExamPaperCreate, ZExamPaperResourceMarkdown, ZExamPaperUpdate } from '@cio/utils/validation/exam-paper';

import { mapZodErrorsToTranslations } from '$lib/utils/validation';
import { snackbar } from '$features/ui/snackbar/store';

const EMPTY_FACETS: ExamPaperFacets = { matiere: [], filiere: [], concours: [], annee: [] };

class ExamPaperApi extends BaseApiWithErrors {
  papers = $state<ExamPaperListItem[]>([]);
  facets = $state<ExamPaperFacets>(EMPTY_FACETS);
  pagination = $state({ page: 1, limit: 24, total: 0, totalPages: 0 });

  detail = $state<ExamPaperDetail | null>(null);
  /** Expressions MathJax refused on the last save, surfaced by the editor. */
  lastMathErrors = $state<string[]>([]);
  archiveReport = $state<ExamPaperArchiveReport | null>(null);
  isUploading = $state(false);

  /** The filters the list was last loaded with, so a mutation can reload the same view. */
  private lastQuery: Partial<TExamPaperListQuery> = {};

  async list(query: Partial<TExamPaperListQuery> = {}) {
    this.lastQuery = query;
    const searchQuery = toQueryStrings(query);

    return this.execute<ListExamPapersRequest>({
      requestFn: () => classroomio['exam-paper'].$get({ query: searchQuery }),
      logContext: 'listing exam papers',
      onSuccess: (response) => {
        this.papers = response.data.items;
        this.facets = response.data.facets;
        this.pagination = response.data.pagination;
      },
      onError: () => {
        snackbar.error('snackbar.exam_papers.fetch_failed');
      }
    });
  }

  async getPaper(examPaperId: string) {
    return this.execute<GetExamPaperRequest>({
      requestFn: () => classroomio['exam-paper'][':examPaperId'].$get({ param: { examPaperId } }),
      logContext: 'fetching exam paper',
      onSuccess: (response) => {
        this.detail = response.data;
      },
      onError: () => {
        snackbar.error('snackbar.exam_papers.fetch_failed');
      }
    });
  }

  async create(fields: TExamPaperCreate): Promise<boolean> {
    const parsed = ZExamPaperCreate.safeParse(fields);
    if (!parsed.success) {
      this.errors = mapZodErrorsToTranslations(parsed.error);
      return false;
    }

    let created = false;

    await this.execute<CreateExamPaperRequest>({
      requestFn: () => classroomio['exam-paper'].$post({ json: parsed.data }),
      logContext: 'creating exam paper',
      onSuccess: () => {
        created = true;
        snackbar.success('snackbar.exam_papers.created');
      },
      onError: (result) => this.reportMutationError(result)
    });

    if (created) {
      await this.list(this.lastQuery);
    }

    return created;
  }

  async update(examPaperId: string, fields: TExamPaperUpdate): Promise<boolean> {
    const parsed = ZExamPaperUpdate.safeParse(fields);
    if (!parsed.success) {
      this.errors = mapZodErrorsToTranslations(parsed.error);
      return false;
    }

    let updated = false;

    await this.execute<UpdateExamPaperRequest>({
      requestFn: () =>
        classroomio['exam-paper'][':examPaperId'].$put({
          param: { examPaperId },
          json: parsed.data
        }),
      logContext: 'updating exam paper',
      onSuccess: () => {
        updated = true;
        snackbar.success('snackbar.exam_papers.updated');
      },
      onError: (result) => this.reportMutationError(result)
    });

    if (updated) {
      await this.list(this.lastQuery);
    }

    return updated;
  }

  async remove(examPaperId: string): Promise<boolean> {
    let deleted = false;

    await this.execute<DeleteExamPaperRequest>({
      requestFn: () => classroomio['exam-paper'][':examPaperId'].$delete({ param: { examPaperId } }),
      logContext: 'deleting exam paper',
      onSuccess: () => {
        deleted = true;
        snackbar.success('snackbar.exam_papers.deleted');
      },
      onError: (result) => this.reportMutationError(result)
    });

    if (deleted) {
      await this.list(this.lastQuery);
    }

    return deleted;
  }

  /**
   * Rewrites one resource from markdown. The route composes the mathematics on
   * the way in and answers with the stored resource, so `mathErrors` reports
   * exactly what MathJax refused rather than a generic failure.
   */
  async saveResourceMarkdown(
    examPaperId: string,
    kind: TExamPaperResourceKind,
    data: TExamPaperResourceMarkdown
  ): Promise<boolean> {
    const parsed = ZExamPaperResourceMarkdown.safeParse(data);
    if (!parsed.success) {
      this.errors = mapZodErrorsToTranslations(parsed.error);
      return false;
    }

    let saved = false;

    await this.execute<SaveResourceMarkdownRequest>({
      requestFn: () =>
        classroomio['exam-paper'][':examPaperId'].resource[':kind'].markdown.$put({
          param: { examPaperId, kind },
          json: parsed.data
        }),
      logContext: 'saving exam paper markdown',
      onSuccess: (response) => {
        saved = true;
        this.lastMathErrors = response.data.mathErrors ?? [];
      },
      onError: (result) => this.reportMutationError(result)
    });

    return saved;
  }

  async removeResource(examPaperId: string, kind: TExamPaperResourceKind): Promise<boolean> {
    let removed = false;

    await this.execute<DeleteResourceRequest>({
      requestFn: () =>
        classroomio['exam-paper'][':examPaperId'].resource[':kind'].$delete({
          param: { examPaperId, kind }
        }),
      logContext: 'deleting exam paper resource',
      onSuccess: () => {
        removed = true;
      },
      onError: (result) => this.reportMutationError(result)
    });

    return removed;
  }

  /**
   * Uploads an azprose `.zip`. Multipart is outside what the RPC client can
   * express, so this one call is built by hand against the same base URL and
   * cookie the typed client uses.
   */
  async importArchive(archive: File): Promise<boolean> {
    this.isUploading = true;
    this.archiveReport = null;
    this.resetErrors();

    const body = new FormData();
    body.append('archive', archive, archive.name);

    try {
      const response = await apiClient.request(`${getRequestBaseUrl()}/exam-paper/import/archive`, {
        method: 'POST',
        body,
        credentials: 'include',
        // A large library ingests slowly: MathJax typesets every formula and each
        // figure is uploaded to object storage before the response comes back.
        timeout: 120000
      });

      const payload = (await response.json()) as { success: boolean; data?: ExamPaperArchiveReportPayload };

      if (!payload.success || !payload.data) {
        snackbar.error('snackbar.exam_papers.import_failed');
        return false;
      }

      this.archiveReport = toArchiveReport(payload.data);
      await this.list(this.lastQuery);

      return true;
    } catch (error) {
      console.error('Error in importing exam paper archive:', error);
      this.error = this.getServerError<string>(error) as string;
      snackbar.error('snackbar.exam_papers.import_failed');

      return false;
    } finally {
      this.isUploading = false;
    }
  }

  private reportMutationError(result: ExamPaperMutationFailure | string) {
    if (typeof result === 'string') {
      snackbar.error(result);
      return;
    }

    if (result.field && result.error) {
      this.errors[result.field] = result.error;
      return;
    }

    snackbar.error('snackbar.exam_papers.save_failed');
  }
}

function toArchiveReport(payload: ExamPaperArchiveReportPayload): ExamPaperArchiveReport {
  return {
    title: payload.paper.title,
    slug: payload.paper.slug,
    created: payload.created,
    images: payload.images.length,
    skipped: payload.skipped,
    mathErrors: payload.mathErrors
  };
}

/** The list route validates a query string, so every filter travels as text. */
function toQueryStrings(query: Partial<TExamPaperListQuery>): Record<string, string> {
  const entries = Object.entries(query)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => [key, String(value)] as const);

  return Object.fromEntries(entries);
}

export const examPaperApi = new ExamPaperApi();
