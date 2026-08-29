import type {
  TExamPaperCreate,
  TExamPaperListQuery,
  TExamPaperResourceKind,
  TExamPaperResourceUpsert,
  TExamPaperUpdate
} from '@cio/utils/validation/exam-paper';
import {
  createExamPaper,
  deleteExamPaper,
  deleteExamPaperResource,
  getExamPaperById,
  getExamPaperBySlug,
  getExamPaperFacets,
  isExamPaperSlugTaken,
  listExamPaperResources,
  listExamPapers,
  updateExamPaper,
  upsertExamPaperResource,
  type ExamPaperFacets,
  type ExamPaperListFilters
} from '@cio/db/queries/exam-paper';
import type { TExamPaper, TExamPaperResource } from '@cio/db/types';

import { AppError, ErrorCodes } from '@api/utils/errors';
import { getFirstOrganization, getOrganizationBySiteName } from '@cio/db/queries/organization';
import { buildExamPaperSlug } from '@cio/utils/validation/exam-paper';
import { getStorageConfig } from '@cio/core/config/storage';
import { sanitizeHtml, sanitizeOptionalHtml } from '@cio/core/utils/sanitize-html';

/**
 * Resolves which organization a public request belongs to.
 *
 * Self-hosted MPStar runs a single organization, so an anonymous visitor carries
 * no org context — `getFirstOrganization()` is the answer. `siteName` stays
 * supported so the same routes keep working if the deployment ever goes
 * multi-tenant, where the tenant host names the org.
 */
export async function resolvePublicOrganizationId(siteName?: string): Promise<string> {
  const organization = siteName ? await getOrganizationBySiteName(siteName) : await getFirstOrganization();

  if (!organization) {
    throw new AppError('Organization not found', ErrorCodes.ORG_NOT_FOUND, 404);
  }

  return organization.id;
}

export interface ExamPaperListResult {
  items: TExamPaper[];
  facets: ExamPaperFacets;
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export interface ExamPaperDetail extends TExamPaper {
  resources: TExamPaperResource[];
}

/**
 * What an anonymous reader needs, and nothing else.
 *
 * The stored resource also carries the markdown it was rendered from and the
 * MathJax preamble that composed it. Both exist for re-rendering, are useless to
 * a reader, and would roughly double the weight of a page that is meant to be
 * read on a phone — so the public route projects them away.
 */
export interface PublicExamPaperResource {
  id: string;
  kind: string;
  format: string;
  contentHtml: string | null;
  /**
   * Ready-to-open address of a `pdf` resource, not the storage key it is stored
   * under. A reader cannot turn a key into a URL without knowing the bucket, and
   * the page that tried used to link at a route that never existed.
   */
  fileUrl: string | null;
}

export interface PublicExamPaperDetail extends TExamPaper {
  resources: PublicExamPaperResource[];
}

function toPublicResource(resource: TExamPaperResource): PublicExamPaperResource {
  const fileUrl = resource.fileKey ? toMediaUrl(resource.fileKey) : null;

  return {
    id: resource.id,
    kind: resource.kind,
    format: resource.format,
    contentHtml: resource.contentHtml,
    fileUrl
  };
}

/** Media objects are served from a public base; a deployment without one has no URL to give. */
function toMediaUrl(fileKey: string): string | null {
  const baseUrl = getStorageConfig().mediaPublicBaseUrl?.replace(/\/$/, '');

  return baseUrl ? `${baseUrl}/${fileKey}` : null;
}

/**
 * Derives a slug from the taxonomy and appends `-2`, `-3`, … until it is free
 * within the organization. Slugs are public URLs, so they must be stable and
 * unique rather than convenient.
 */
async function resolveUniqueSlug(organizationId: string, desired: string): Promise<string> {
  let candidate = desired;
  let suffix = 1;

  while (await isExamPaperSlugTaken(organizationId, candidate)) {
    suffix += 1;
    candidate = `${desired}-${suffix}`;
  }

  return candidate;
}

export async function listExamPapersService(
  organizationId: string,
  query: TExamPaperListQuery,
  options: { includeUnpublished: boolean }
): Promise<ExamPaperListResult> {
  const filters: ExamPaperListFilters = {
    organizationId,
    matiere: query.matiere,
    filiere: query.filiere,
    concours: query.concours,
    annee: query.annee,
    search: query.q,
    publishedOnly: !options.includeUnpublished
  };

  const { items, total } = await listExamPapers({
    ...filters,
    sort: query.sort,
    page: query.page,
    limit: query.limit
  });

  const facets = await getExamPaperFacets(filters);
  const totalPages = Math.max(1, Math.ceil(total / query.limit));

  return {
    items,
    facets,
    pagination: { page: query.page, limit: query.limit, total, totalPages }
  };
}

/**
 * Public detail view. Unpublished papers and unpublished resources are invisible
 * to anonymous callers, and `authenticated`-only resources are withheld until the
 * caller is signed in — the hook a corrigé paywall would use later.
 */
export async function getPublicExamPaperService(
  organizationId: string,
  slug: string,
  viewer: { isAuthenticated: boolean }
): Promise<PublicExamPaperDetail> {
  const paper = await getExamPaperBySlug(organizationId, slug);
  if (!paper || !paper.isPublished) {
    throw new AppError('Exam paper not found', ErrorCodes.NOT_FOUND, 404);
  }

  const resources = await listExamPaperResources(paper.id);
  const visible = resources.filter((resource) => {
    if (!resource.isPublished) return false;
    if (resource.visibility === 'authenticated') return viewer.isAuthenticated;

    return true;
  });

  return { ...paper, resources: visible.map(toPublicResource) };
}

/** Admin detail view: everything, published or not. */
export async function getExamPaperService(examPaperId: string, organizationId: string): Promise<ExamPaperDetail> {
  const paper = await getExamPaperById(examPaperId);
  if (!paper || paper.organizationId !== organizationId) {
    throw new AppError('Exam paper not found', ErrorCodes.NOT_FOUND, 404);
  }

  const resources = await listExamPaperResources(paper.id);

  return { ...paper, resources };
}

export async function createExamPaperService(
  organizationId: string,
  profileId: string,
  data: TExamPaperCreate
): Promise<TExamPaper> {
  const desiredSlug = data.slug ?? buildExamPaperSlug(data);
  const slug = await resolveUniqueSlug(organizationId, desiredSlug);
  const description = sanitizeOptionalHtml(data.description);

  const paper = await createExamPaper({
    organizationId,
    createdByProfileId: profileId,
    slug,
    title: data.title,
    description,
    matiere: data.matiere,
    filiere: data.filiere,
    concours: data.concours,
    annee: data.annee,
    epreuve: data.epreuve,
    isPublished: data.isPublished
  });

  if (!paper) {
    throw new AppError('Failed to create exam paper', ErrorCodes.INTERNAL_ERROR, 500);
  }

  return paper;
}

export async function updateExamPaperService(
  examPaperId: string,
  organizationId: string,
  data: TExamPaperUpdate
): Promise<TExamPaper> {
  const existing = await getExamPaperById(examPaperId);
  if (!existing || existing.organizationId !== organizationId) {
    throw new AppError('Exam paper not found', ErrorCodes.NOT_FOUND, 404);
  }

  // A slug change breaks every link already shared with students, so only honour
  // an explicit one — never silently re-derive it when the taxonomy is edited.
  let slug: string | undefined;
  if (data.slug && data.slug !== existing.slug) {
    slug = await resolveUniqueSlug(organizationId, data.slug);
  }

  const description = sanitizeOptionalHtml(data.description);

  const paper = await updateExamPaper(examPaperId, {
    ...(slug ? { slug } : {}),
    ...(data.title !== undefined ? { title: data.title } : {}),
    ...(data.description !== undefined ? { description } : {}),
    ...(data.matiere !== undefined ? { matiere: data.matiere } : {}),
    ...(data.filiere !== undefined ? { filiere: data.filiere } : {}),
    ...(data.concours !== undefined ? { concours: data.concours } : {}),
    ...(data.annee !== undefined ? { annee: data.annee } : {}),
    ...(data.epreuve !== undefined ? { epreuve: data.epreuve } : {}),
    ...(data.isPublished !== undefined ? { isPublished: data.isPublished } : {})
  });

  if (!paper) {
    throw new AppError('Exam paper not found', ErrorCodes.NOT_FOUND, 404);
  }

  return paper;
}

export async function deleteExamPaperService(examPaperId: string, organizationId: string): Promise<TExamPaper> {
  const existing = await getExamPaperById(examPaperId);
  if (!existing || existing.organizationId !== organizationId) {
    throw new AppError('Exam paper not found', ErrorCodes.NOT_FOUND, 404);
  }

  const paper = await deleteExamPaper(examPaperId);
  if (!paper) {
    throw new AppError('Failed to delete exam paper', ErrorCodes.INTERNAL_ERROR, 500);
  }

  return paper;
}

export async function upsertExamPaperResourceService(
  examPaperId: string,
  organizationId: string,
  data: TExamPaperResourceUpsert
): Promise<TExamPaperResource> {
  const paper = await getExamPaperById(examPaperId);
  if (!paper || paper.organizationId !== organizationId) {
    throw new AppError('Exam paper not found', ErrorCodes.NOT_FOUND, 404);
  }

  // HTML arrives pre-rendered from the ingest pipeline, but it is still stored
  // markup that will be injected into a page — sanitize at the write site.
  const contentHtml = data.contentHtml ? sanitizeHtml(data.contentHtml) : null;

  const resource = await upsertExamPaperResource({
    examPaperId,
    kind: data.kind,
    format: data.format,
    visibility: data.visibility,
    isPublished: data.isPublished,
    contentHtml,
    sourceMarkdown: data.sourceMarkdown ?? null,
    math: data.math ?? null,
    mathErrors: data.mathErrors ?? null,
    fileKey: data.fileKey ?? null,
    fileSizeBytes: data.fileSizeBytes ?? null
  });

  if (!resource) {
    throw new AppError('Failed to save exam paper resource', ErrorCodes.INTERNAL_ERROR, 500);
  }

  return resource;
}

export async function deleteExamPaperResourceService(
  examPaperId: string,
  organizationId: string,
  kind: TExamPaperResourceKind
): Promise<TExamPaperResource> {
  const paper = await getExamPaperById(examPaperId);
  if (!paper || paper.organizationId !== organizationId) {
    throw new AppError('Exam paper not found', ErrorCodes.NOT_FOUND, 404);
  }

  const resource = await deleteExamPaperResource(examPaperId, kind);
  if (!resource) {
    throw new AppError('Exam paper resource not found', ErrorCodes.NOT_FOUND, 404);
  }

  return resource;
}
