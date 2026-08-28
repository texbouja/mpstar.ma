import { error, fail } from '@sveltejs/kit';

import { assertTeacher, isTeacher } from '$lib/server/guards';
import { authedApi } from '$lib/server/api';
import { getAuthCookieHeader } from '$lib/server/session';

/**
 * One exercise: its questions, and — for the teaching team — the form to add more.
 *
 * `PUT /:exerciseId` upserts questions **by id**: an entry carrying an `id` is
 * updated, one without is created, one with `deletedAt` removed. So adding a
 * question means sending only that question — resending the existing ones without
 * their ids duplicates them, which is exactly what happened the first time.
 */
export const load = async ({ params, locals, cookies }) => {
  const api = authedApi(getAuthCookieHeader(cookies), locals.organizationId!);
  const { courseId, exerciseId } = params;

  const response = await api.course[':courseId'].exercise[':exerciseId'].$get({
    param: { courseId, exerciseId }
  });

  if (response.status === 404 || response.status === 403) error(404, 'Exercice introuvable');
  if (!response.ok) error(response.status, "Impossible de charger l'exercice");

  const payload = await response.json();
  if (!payload.success) error(500, "Impossible de charger l'exercice");

  // A student's own submissions come back on the exercise; the teaching team gets
  // the whole class through the grading list instead.
  const mine = await api.course[':courseId'].exercise[':exerciseId'].submissions.$get({
    param: { courseId, exerciseId }
  });
  const minePayload = mine.ok ? await mine.json() : null;

  return {
    courseId,
    exercise: payload.data,
    canEdit: isTeacher(locals.roleId),
    submissions: minePayload && minePayload.success ? minePayload.data : []
  };
};

export const actions = {
  addQuestion: async ({ params, request, locals, cookies }) => {
    assertTeacher(locals);

    const form = await request.formData();
    const question = String(form.get('question') ?? '').trim();
    const points = Number(form.get('points') ?? 1);
    const questionTypeId = Number(form.get('questionTypeId') ?? 3);

    if (!question) return fail(400, { questionMissing: true });

    const api = authedApi(getAuthCookieHeader(cookies), locals.organizationId!);
    const { courseId, exerciseId } = params;

    const response = await api.course[':courseId'].exercise[':exerciseId'].$put({
      param: { courseId, exerciseId },
      json: { questions: [{ question, questionTypeId, points }] }
    });

    if (!response.ok) return fail(response.status, { questionFailed: true });

    return { questionAdded: true };
  },

  /**
   * A student hands in their work. Every question gets an entry, even an empty
   * one: the API requires at least one answer, and a blank field is a deliberate
   * "not answered" rather than a missing record the teacher cannot see.
   */
  submit: async ({ params, request, locals, cookies }) => {
    const form = await request.formData();
    const answers: { questionId: number; answer: string }[] = [];

    for (const [key, value] of form.entries()) {
      if (!key.startsWith('q_')) continue;

      const questionId = Number(key.slice(2));
      if (Number.isNaN(questionId)) continue;

      answers.push({ questionId, answer: String(value) });
    }

    if (answers.length === 0) return fail(400, { submitEmpty: true });

    const api = authedApi(getAuthCookieHeader(cookies), locals.organizationId!);
    const { courseId, exerciseId } = params;

    const response = await api.course[':courseId'].exercise[':exerciseId'].submission.$post({
      param: { courseId, exerciseId },
      json: { exerciseId, answers }
    });

    if (!response.ok) return fail(response.status, { submitFailed: true });

    return { submitted: true };
  }
};
