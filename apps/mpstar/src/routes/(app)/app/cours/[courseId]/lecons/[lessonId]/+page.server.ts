import { error, fail } from '@sveltejs/kit';

import { assertTeacher, isTeacher } from '$lib/server/guards';
import { authedApi } from '$lib/server/api';
import { getAuthCookieHeader } from '$lib/server/session';
import { presignDocumentLinks, uploadLessonDocument, type LessonDocument } from '$lib/server/documents';

/**
 * A lesson: read by students, edited by the teaching team.
 *
 * Content lives in `lesson_language` keyed by locale, so the same lesson can hold
 * several translations. MPStar is French-first, so `fr` is the working locale —
 * the parameter stays in the URL of the API call rather than hard-coded deeper,
 * so adding a language later is a routing change, not a schema one.
 */
const LOCALE = 'fr';

export const load = async ({ params, locals, cookies }) => {
  const api = authedApi(getAuthCookieHeader(cookies), locals.organizationId!);
  const { courseId, lessonId } = params;

  const [lessonRes, contentRes, resourceRes] = await Promise.all([
    api.course[':courseId'].lesson[':lessonId'].$get({ param: { courseId, lessonId } }),
    api.course[':courseId'].lesson[':lessonId'].language[':locale'].$get({
      param: { courseId, lessonId, locale: LOCALE }
    }),
    api.course[':courseId'].lesson[':lessonId'].resource.$get({ param: { courseId, lessonId } })
  ]);

  if (lessonRes.status === 404 || lessonRes.status === 403) error(404, 'Leçon introuvable');
  if (!lessonRes.ok) error(lessonRes.status, 'Impossible de charger la leçon');

  const lesson = await lessonRes.json();
  if (!lesson.success) error(500, 'Impossible de charger la leçon');

  // A lesson with no translation yet answers 404 — an empty draft, not a failure.
  const contentPayload = contentRes.ok ? await contentRes.json() : null;
  const content = contentPayload && contentPayload.success ? (contentPayload.data?.content ?? '') : '';

  const documents: LessonDocument[] = lesson.data?.documents ?? [];
  const freshLinks = await presignDocumentLinks(
    api,
    documents.map((document) => document.key)
  );

  const resourcePayload = resourceRes.ok ? await resourceRes.json() : null;
  const resources = resourcePayload && resourcePayload.success ? resourcePayload.data : [];

  return {
    courseId,
    resources,
    lesson: lesson.data,
    content,
    canEdit: isTeacher(locals.roleId),
    documents: documents.map((document) => ({
      ...document,
      link: freshLinks[document.key] ?? document.link
    }))
  };
};

export const actions = {
  save: async ({ params, request, locals, cookies }) => {
    assertTeacher(locals);

    const form = await request.formData();
    const content = String(form.get('content') ?? '');

    const api = authedApi(getAuthCookieHeader(cookies), locals.organizationId!);
    const { courseId, lessonId } = params;

    const response = await api.course[':courseId'].lesson[':lessonId'].language[':locale'].$put({
      param: { courseId, lessonId, locale: LOCALE },
      json: { content }
    });

    // The row may not exist on a first save; create it, then report either outcome.
    if (response.status === 404) {
      const created = await api.course[':courseId'].lesson[':lessonId'].language.$post({
        param: { courseId, lessonId },
        json: { locale: LOCALE, content }
      });

      if (!created.ok) return fail(created.status, { saveFailed: true });

      return { saved: true };
    }

    if (!response.ok) return fail(response.status, { saveFailed: true });

    return { saved: true };
  },

  addDocument: async ({ params, request, locals, cookies }) => {
    assertTeacher(locals);

    const form = await request.formData();
    const file = form.get('document');

    if (!(file instanceof File) || file.size === 0) {
      return fail(400, { uploadError: 'missing' });
    }

    const api = authedApi(getAuthCookieHeader(cookies), locals.organizationId!);
    const { courseId, lessonId } = params;

    // The list is read back rather than tracked client-side: two teachers editing
    // the same lesson would otherwise overwrite each other's attachments.
    const lessonRes = await api.course[':courseId'].lesson[':lessonId'].$get({ param: { courseId, lessonId } });
    if (!lessonRes.ok) return fail(lessonRes.status, { uploadError: 'uploadFailed' });

    const lessonPayload = await lessonRes.json();
    if (!lessonPayload.success) return fail(500, { uploadError: 'uploadFailed' });

    const documents: LessonDocument[] = lessonPayload.data?.documents ?? [];
    const outcome = await uploadLessonDocument(api, { lessonId, file, position: documents.length });

    if ('errorKey' in outcome) return fail(400, { uploadError: outcome.errorKey });

    const updated = await api.course[':courseId'].lesson[':lessonId'].$put({
      param: { courseId, lessonId },
      json: { documents: [...documents, outcome.document] }
    });

    if (!updated.ok) return fail(updated.status, { uploadError: 'uploadFailed' });

    return { uploaded: true };
  },

  addResource: async ({ params, request, locals, cookies }) => {
    assertTeacher(locals);

    const form = await request.formData();
    const file = form.get('markdown');
    const title = String(form.get('title') ?? '').trim();

    if (!(file instanceof File) || file.size === 0 || !title) {
      return fail(400, { resourceError: 'missing' });
    }

    const api = authedApi(getAuthCookieHeader(cookies), locals.organizationId!);
    const { courseId, lessonId } = params;

    // Packages and preamble come from the author's azprose configuration. Until
    // the archive import lands they are typed in, so the same macros a teacher
    // uses in their editor resolve here too.
    const response = await api.course[':courseId'].lesson[':lessonId'].resource.$post({
      param: { courseId, lessonId },
      json: {
        title,
        markdown: await file.text(),
        math: {
          packages: String(form.get('packages') ?? '')
            .split(',')
            .map((name) => name.trim())
            .filter(Boolean),
          preamble: String(form.get('preamble') ?? '')
        }
      }
    });

    if (!response.ok) return fail(response.status, { resourceError: 'renderFailed' });

    const created = await response.json();

    // A resource with unparsable formulas is still saved — the rest of the
    // document is worth keeping — but the author must be told which ones failed.
    return { resourceMathErrors: created.success ? (created.data?.mathErrors ?? []) : [] };
  },

  removeResource: async ({ params, request, locals, cookies }) => {
    assertTeacher(locals);

    const form = await request.formData();
    const resourceId = String(form.get('resourceId') ?? '');

    if (!resourceId) return fail(400, { resourceError: 'missing' });

    const api = authedApi(getAuthCookieHeader(cookies), locals.organizationId!);
    const { courseId, lessonId } = params;

    const response = await api.course[':courseId'].lesson[':lessonId'].resource[':resourceId'].$delete({
      param: { courseId, lessonId, resourceId }
    });

    if (!response.ok) return fail(response.status, { resourceError: 'renderFailed' });

    return { resourceRemoved: true };
  },

  removeDocument: async ({ params, request, locals, cookies }) => {
    assertTeacher(locals);

    const form = await request.formData();
    const key = String(form.get('key') ?? '');

    if (!key) return fail(400, { uploadError: 'missing' });

    const api = authedApi(getAuthCookieHeader(cookies), locals.organizationId!);
    const { courseId, lessonId } = params;

    const lessonRes = await api.course[':courseId'].lesson[':lessonId'].$get({ param: { courseId, lessonId } });
    if (!lessonRes.ok) return fail(lessonRes.status, { uploadError: 'uploadFailed' });

    const lessonPayload = await lessonRes.json();
    if (!lessonPayload.success) return fail(500, { uploadError: 'uploadFailed' });

    const documents: LessonDocument[] = lessonPayload.data?.documents ?? [];

    const response = await api.course[':courseId'].lesson[':lessonId'].$put({
      param: { courseId, lessonId },
      json: { documents: documents.filter((document) => document.key !== key) }
    });

    if (!response.ok) return fail(response.status, { uploadError: 'uploadFailed' });

    return { removed: true };
  }
};
