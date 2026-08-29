import { classroomio, type InferResponseType } from '$lib/utils/services/api';

export type ListExamPapersRequest = (typeof classroomio)['exam-paper']['$get'];
export type ListExamPapersResponse = InferResponseType<ListExamPapersRequest>;
export type ListExamPapersSuccess = Extract<ListExamPapersResponse, { success: true }>;
export type ExamPaperListResult = ListExamPapersSuccess['data'];
export type ExamPaperListItem = ExamPaperListResult['items'][number];
export type ExamPaperFacets = ExamPaperListResult['facets'];
export type ExamPaperFacet = ExamPaperFacets['matiere'][number];

export type GetExamPaperRequest = (typeof classroomio)['exam-paper'][':examPaperId']['$get'];
export type GetExamPaperSuccess = Extract<InferResponseType<GetExamPaperRequest>, { success: true }>;
export type ExamPaperDetail = GetExamPaperSuccess['data'];
export type ExamPaperResource = ExamPaperDetail['resources'][number];

export type CreateExamPaperRequest = (typeof classroomio)['exam-paper']['$post'];
export type UpdateExamPaperRequest = (typeof classroomio)['exam-paper'][':examPaperId']['$put'];
export type DeleteExamPaperRequest = (typeof classroomio)['exam-paper'][':examPaperId']['$delete'];
export type ImportExamPaperRequest = (typeof classroomio)['exam-paper']['import']['$post'];
export type SaveResourceMarkdownRequest =
  (typeof classroomio)['exam-paper'][':examPaperId']['resource'][':kind']['markdown']['$put'];
export type DeleteResourceRequest = (typeof classroomio)['exam-paper'][':examPaperId']['resource'][':kind']['$delete'];

/**
 * The archive route is multipart, which the RPC client cannot express, so the
 * upload is a hand-built request. Its report is therefore typed here rather than
 * inferred: a partial import is the normal case for a large library, and the
 * screen has to say precisely which figures were refused and which formulas
 * MathJax could not typeset.
 */
export interface ExamPaperArchiveReport {
  title: string;
  slug: string;
  created: boolean;
  images: number;
  skipped: { path: string; reason: string }[];
  mathErrors: { kind: string; expressions: string[] }[];
}

/** Raw shape returned by the multipart archive route, before it is folded into a report. */
export interface ExamPaperArchiveReportPayload {
  paper: { title: string; slug: string };
  created: boolean;
  images: { path: string; url: string }[];
  skipped: { path: string; reason: string }[];
  mathErrors: { kind: string; expressions: string[] }[];
}

/**
 * The failure shapes the API can answer with, as the RPC client infers them.
 * Routes differ in whether they name a field or only carry a message, so the
 * one handler that reports them accepts the union rather than the narrowest arm.
 */
export interface ExamPaperMutationFailure {
  success: false;
  error?: string;
  code?: string;
  field?: string;
  message?: string;
}
