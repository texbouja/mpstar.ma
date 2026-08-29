import type { TExamPaper, TExamPaperResource, TNewExamPaper, TNewExamPaperResource } from '@db/types';
import { and, asc, count, desc, eq, ilike, or, sql } from 'drizzle-orm';

import * as schema from '@db/schema';
import { db } from '@db/drizzle';

export interface ExamPaperListFilters {
  organizationId: string;
  matiere?: string;
  filiere?: string;
  concours?: string;
  annee?: number;
  search?: string;
  /** Anonymous visitors only ever see published papers; the admin list passes false. */
  publishedOnly: boolean;
}

export interface ExamPaperListOptions extends ExamPaperListFilters {
  sort: 'recent' | 'oldest' | 'title';
  page: number;
  limit: number;
}

export interface ExamPaperFacet {
  value: string;
  count: number;
}

export interface ExamPaperFacets {
  matiere: ExamPaperFacet[];
  filiere: ExamPaperFacet[];
  concours: ExamPaperFacet[];
  annee: ExamPaperFacet[];
}

/**
 * Builds the WHERE clause shared by the list, the count and the facets so a filter
 * can never drift between the three — a facet count that disagrees with the list it
 * sits next to is worse than no facet at all.
 */
function buildExamPaperWhere(filters: ExamPaperListFilters) {
  const conditions = [eq(schema.examPaper.organizationId, filters.organizationId)];

  if (filters.publishedOnly) {
    conditions.push(eq(schema.examPaper.isPublished, true));
  }

  if (filters.matiere) conditions.push(eq(schema.examPaper.matiere, filters.matiere));
  if (filters.filiere) conditions.push(eq(schema.examPaper.filiere, filters.filiere));
  if (filters.concours) conditions.push(eq(schema.examPaper.concours, filters.concours));
  if (filters.annee !== undefined) conditions.push(eq(schema.examPaper.annee, filters.annee));

  if (filters.search) {
    const pattern = `%${filters.search}%`;
    const matches = or(ilike(schema.examPaper.title, pattern), ilike(schema.examPaper.description, pattern));
    if (matches) conditions.push(matches);
  }

  return and(...conditions);
}

function buildExamPaperOrderBy(sort: ExamPaperListOptions['sort']) {
  if (sort === 'oldest') return [asc(schema.examPaper.annee), asc(schema.examPaper.title)];
  if (sort === 'title') return [asc(schema.examPaper.title)];

  return [desc(schema.examPaper.annee), asc(schema.examPaper.title)];
}

export async function listExamPapers(options: ExamPaperListOptions): Promise<{ items: TExamPaper[]; total: number }> {
  try {
    const where = buildExamPaperWhere(options);
    const offset = (options.page - 1) * options.limit;

    const items = await db
      .select()
      .from(schema.examPaper)
      .where(where)
      .orderBy(...buildExamPaperOrderBy(options.sort))
      .limit(options.limit)
      .offset(offset);

    const [totalRow] = await db.select({ value: count() }).from(schema.examPaper).where(where);

    return { items, total: totalRow?.value ?? 0 };
  } catch (error) {
    console.error('listExamPapers error:', error);
    throw new Error('Failed to list exam papers');
  }
}

/**
 * Facet counts for the inventory sidebar.
 *
 * Each axis is counted against the *other* active filters but not against itself,
 * so picking "MP" still shows how many papers each other filière holds — the
 * behaviour people expect from a faceted catalogue.
 */
export async function getExamPaperFacets(filters: ExamPaperListFilters): Promise<ExamPaperFacets> {
  try {
    const countColumn = count();

    const [matiere, filiere, concours, annee] = await Promise.all([
      db
        .select({ value: schema.examPaper.matiere, count: countColumn })
        .from(schema.examPaper)
        .where(buildExamPaperWhere({ ...filters, matiere: undefined }))
        .groupBy(schema.examPaper.matiere),
      db
        .select({ value: schema.examPaper.filiere, count: countColumn })
        .from(schema.examPaper)
        .where(buildExamPaperWhere({ ...filters, filiere: undefined }))
        .groupBy(schema.examPaper.filiere),
      db
        .select({ value: schema.examPaper.concours, count: countColumn })
        .from(schema.examPaper)
        .where(buildExamPaperWhere({ ...filters, concours: undefined }))
        .groupBy(schema.examPaper.concours),
      db
        .select({ value: sql<string>`${schema.examPaper.annee}::text`, count: countColumn })
        .from(schema.examPaper)
        .where(buildExamPaperWhere({ ...filters, annee: undefined }))
        .groupBy(schema.examPaper.annee)
    ]);

    return { matiere, filiere, concours, annee };
  } catch (error) {
    console.error('getExamPaperFacets error:', error);
    throw new Error('Failed to compute exam paper facets');
  }
}

export async function getExamPaperById(examPaperId: string): Promise<TExamPaper | null> {
  try {
    const [paper] = await db.select().from(schema.examPaper).where(eq(schema.examPaper.id, examPaperId)).limit(1);

    return paper ?? null;
  } catch (error) {
    console.error('getExamPaperById error:', error);
    throw new Error('Failed to get exam paper');
  }
}

export async function getExamPaperBySlug(organizationId: string, slug: string): Promise<TExamPaper | null> {
  try {
    const [paper] = await db
      .select()
      .from(schema.examPaper)
      .where(and(eq(schema.examPaper.organizationId, organizationId), eq(schema.examPaper.slug, slug)))
      .limit(1);

    return paper ?? null;
  } catch (error) {
    console.error('getExamPaperBySlug error:', error);
    throw new Error('Failed to get exam paper by slug');
  }
}

export async function isExamPaperSlugTaken(organizationId: string, slug: string): Promise<boolean> {
  try {
    const [row] = await db
      .select({ id: schema.examPaper.id })
      .from(schema.examPaper)
      .where(and(eq(schema.examPaper.organizationId, organizationId), eq(schema.examPaper.slug, slug)))
      .limit(1);

    return Boolean(row);
  } catch (error) {
    console.error('isExamPaperSlugTaken error:', error);
    throw new Error('Failed to check exam paper slug');
  }
}

export async function createExamPaper(data: TNewExamPaper): Promise<TExamPaper | null> {
  try {
    const [paper] = await db.insert(schema.examPaper).values(data).returning();

    return paper ?? null;
  } catch (error) {
    console.error('createExamPaper error:', error);
    throw new Error('Failed to create exam paper');
  }
}

export async function updateExamPaper(examPaperId: string, data: Partial<TNewExamPaper>): Promise<TExamPaper | null> {
  try {
    const [paper] = await db
      .update(schema.examPaper)
      .set({ ...data, updatedAt: new Date().toISOString() })
      .where(eq(schema.examPaper.id, examPaperId))
      .returning();

    return paper ?? null;
  } catch (error) {
    console.error('updateExamPaper error:', error);
    throw new Error('Failed to update exam paper');
  }
}

export async function deleteExamPaper(examPaperId: string): Promise<TExamPaper | null> {
  try {
    const [paper] = await db.delete(schema.examPaper).where(eq(schema.examPaper.id, examPaperId)).returning();

    return paper ?? null;
  } catch (error) {
    console.error('deleteExamPaper error:', error);
    throw new Error('Failed to delete exam paper');
  }
}

export async function listExamPaperResources(examPaperId: string): Promise<TExamPaperResource[]> {
  try {
    return await db
      .select()
      .from(schema.examPaperResource)
      .where(eq(schema.examPaperResource.examPaperId, examPaperId))
      .orderBy(asc(schema.examPaperResource.kind));
  } catch (error) {
    console.error('listExamPaperResources error:', error);
    throw new Error('Failed to list exam paper resources');
  }
}

export async function getExamPaperResource(examPaperId: string, kind: string): Promise<TExamPaperResource | null> {
  try {
    const [resource] = await db
      .select()
      .from(schema.examPaperResource)
      .where(and(eq(schema.examPaperResource.examPaperId, examPaperId), eq(schema.examPaperResource.kind, kind)))
      .limit(1);

    return resource ?? null;
  } catch (error) {
    console.error('getExamPaperResource error:', error);
    throw new Error('Failed to get exam paper resource');
  }
}

/**
 * One resource per (paper, kind), so re-importing an énoncé replaces it instead of
 * accumulating duplicates. The unique constraint backs the conflict target.
 */
export async function upsertExamPaperResource(data: TNewExamPaperResource): Promise<TExamPaperResource | null> {
  try {
    const [resource] = await db
      .insert(schema.examPaperResource)
      .values(data)
      .onConflictDoUpdate({
        target: [schema.examPaperResource.examPaperId, schema.examPaperResource.kind],
        set: {
          format: data.format,
          visibility: data.visibility,
          isPublished: data.isPublished,
          contentHtml: data.contentHtml,
          sourceMarkdown: data.sourceMarkdown,
          math: data.math,
          mathErrors: data.mathErrors,
          fileKey: data.fileKey,
          fileSizeBytes: data.fileSizeBytes,
          updatedAt: new Date().toISOString()
        }
      })
      .returning();

    return resource ?? null;
  } catch (error) {
    console.error('upsertExamPaperResource error:', error);
    throw new Error('Failed to upsert exam paper resource');
  }
}

export async function deleteExamPaperResource(examPaperId: string, kind: string): Promise<TExamPaperResource | null> {
  try {
    const [resource] = await db
      .delete(schema.examPaperResource)
      .where(and(eq(schema.examPaperResource.examPaperId, examPaperId), eq(schema.examPaperResource.kind, kind)))
      .returning();

    return resource ?? null;
  } catch (error) {
    console.error('deleteExamPaperResource error:', error);
    throw new Error('Failed to delete exam paper resource');
  }
}
