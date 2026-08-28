import { error, fail } from '@sveltejs/kit';

import { assertTeacher, isTeacher } from '$lib/server/guards';
import { authedApi } from '$lib/server/api';
import { getAuthCookieHeader } from '$lib/server/session';

/**
 * One course: its sections, lessons and exercises.
 *
 * `GET /course/:courseId` already returns the whole tree — group, members,
 * sections, lessons — so the page needs a single call. Access is enforced by
 * `courseMemberMiddleware` on the API: a student enrolled through their class
 * reads it, anyone else gets a 404.
 */
export const load = async ({ params, locals, cookies }) => {
  const api = authedApi(getAuthCookieHeader(cookies), locals.organizationId!);
  const response = await api.course[':courseId'].$get({
    param: { courseId: params.courseId },
    query: {}
  });

  if (response.status === 404 || response.status === 403) {
    error(404, 'Cours introuvable');
  }

  if (!response.ok) error(response.status, 'Impossible de charger le cours');

  const payload = await response.json();
  if (!payload.success) error(500, 'Impossible de charger le cours');

  // Students see how far they are; the teaching team has the gradebook instead,
  // which answers the same question for the whole class in one view.
  let progress = null;

  if (!isTeacher(locals.roleId) && locals.user) {
    const progressRes = await api.course[':courseId'].progress.$get({
      param: { courseId: params.courseId },
      query: { profileId: locals.user.id }
    });

    if (progressRes.ok) {
      const progressPayload = await progressRes.json();
      if (progressPayload.success) progress = progressPayload.data;
    }
  }

  return { course: payload.data, canEdit: isTeacher(locals.roleId), progress };
};

export const actions = {
  addSection: async ({ params, request, locals, cookies }) => {
    assertTeacher(locals);

    const form = await request.formData();
    const title = String(form.get('title') ?? '').trim();

    if (!title) return fail(400, { sectionTitleMissing: true });

    const api = authedApi(getAuthCookieHeader(cookies), locals.organizationId!);
    const response = await api.course[':courseId'].section.$post({
      param: { courseId: params.courseId },
      json: { title, courseId: params.courseId }
    });

    if (!response.ok) return fail(response.status, { sectionFailed: true });

    return { sectionCreated: true };
  },

  /**
   * Creates a lesson inside a chapter. `sectionId` comes from the form rather
   * than the URL so each chapter can carry its own inline form — the teacher
   * adds a lesson where they are looking, not from a separate screen.
   */
  addLesson: async ({ params, request, locals, cookies }) => {
    assertTeacher(locals);

    const form = await request.formData();
    const title = String(form.get('title') ?? '').trim();
    const sectionId = String(form.get('sectionId') ?? '') || undefined;

    if (!title) return fail(400, { lessonTitleMissing: true, sectionId });

    const api = authedApi(getAuthCookieHeader(cookies), locals.organizationId!);
    const response = await api.course[':courseId'].lesson.$post({
      param: { courseId: params.courseId },
      json: { title, courseId: params.courseId, sectionId }
    });

    if (!response.ok) return fail(response.status, { lessonFailed: true, sectionId });

    return { lessonCreated: true };
  },

  /**
   * Creates an exercise in a chapter. `dueBy` is optional: a TD handed out with no
   * deadline is as ordinary as a DS with one, so an empty field must not become
   * an invalid date.
   */
  addExercise: async ({ params, request, locals, cookies }) => {
    assertTeacher(locals);

    const form = await request.formData();
    const title = String(form.get('title') ?? '').trim();
    const sectionId = String(form.get('sectionId') ?? '') || undefined;
    const dueBy = String(form.get('dueBy') ?? '').trim();

    if (!title) return fail(400, { exerciseTitleMissing: true, sectionId });

    const api = authedApi(getAuthCookieHeader(cookies), locals.organizationId!);
    const response = await api.course[':courseId'].exercise.$post({
      param: { courseId: params.courseId },
      json: { title, courseId: params.courseId, sectionId, ...(dueBy ? { dueBy } : {}) }
    });

    if (!response.ok) return fail(response.status, { exerciseFailed: true, sectionId });

    return { exerciseCreated: true };
  }
};
