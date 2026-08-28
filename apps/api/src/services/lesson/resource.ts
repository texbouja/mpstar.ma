import {
  createLessonResource,
  deleteLessonResource,
  getLessonResource,
  listLessonResources
} from '@cio/db/queries/lesson';
import { AppError, ErrorCodes } from '@api/utils/errors';

import type { TLessonResourceCreate } from '@cio/utils/validation/lesson';
import { renderAcademicMarkdown } from '@api/services/render/academic-markdown';

/**
 * Lesson resources: markdown authored outside the app, rendered once at ingest.
 *
 * Rendering happens on write rather than on read. A resource is written once and
 * read by a whole class for a term, so paying MathJax's cost per save instead of
 * per view is the right trade — and it means the reader's page ships no math
 * library at all.
 */
export async function listLessonResourcesService(lessonId: string) {
  return listLessonResources(lessonId);
}

export async function createLessonResourceService(lessonId: string, data: TLessonResourceCreate) {
  const { html, mathErrors } = await renderAcademicMarkdown(data.markdown, data.math);

  const resource = await createLessonResource({
    lessonId,
    title: data.title,
    contentHtml: html,
    sourceMarkdown: data.markdown,
    math: data.math,
    // A formula MathJax could not parse must not lose the document: the rest
    // renders, and the failures are reported back so the author can fix them.
    mathErrors,
    position: (await listLessonResources(lessonId)).length
  });

  if (!resource) throw new AppError('Failed to create lesson resource', ErrorCodes.INTERNAL_ERROR, 500);

  return resource;
}

export async function deleteLessonResourceService(lessonId: string, resourceId: string) {
  const resource = await getLessonResource(resourceId);

  if (!resource) throw new AppError('Lesson resource not found', ErrorCodes.NOT_FOUND, 404);

  // The route's course guard proves the caller teaches *this* lesson's course.
  // Without this check, that guard could be satisfied with one lesson while the
  // id in the body points at another course's resource.
  if (resource.lessonId !== lessonId) {
    throw new AppError('Resource does not belong to this lesson', ErrorCodes.UNAUTHORIZED, 403);
  }

  const deleted = await deleteLessonResource(resourceId);

  if (!deleted) throw new AppError('Failed to delete lesson resource', ErrorCodes.INTERNAL_ERROR, 500);

  return { id: resourceId };
}
