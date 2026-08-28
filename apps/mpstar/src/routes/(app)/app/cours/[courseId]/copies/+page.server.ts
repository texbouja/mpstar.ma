import { assertTeacher, requireTeacher } from '$lib/server/guards';
import { authedApi } from '$lib/server/api';
import { error, fail } from '@sveltejs/kit';
import { getAuthCookieHeader } from '$lib/server/session';

/**
 * The grading queue: every submission on this course awaiting a mark.
 *
 * Grades go through `PUT /submission/:id/grades`, which takes a per-answer score
 * plus a total. The total is recomputed here from the per-answer marks rather
 * than trusted from the form, so the two can never disagree in the database.
 */
export const load = async ({ params, locals, cookies }) => {
  requireTeacher(locals);

  const api = authedApi(getAuthCookieHeader(cookies), locals.organizationId!);
  const response = await api.course[':courseId'].submission['for-grading'].$get({
    param: { courseId: params.courseId }
  });

  if (!response.ok) error(response.status, 'Impossible de charger les copies');

  const payload = await response.json();
  if (!payload.success) error(500, 'Impossible de charger les copies');

  // `for-grading` answers with `{ sections, submissionIdData }`: the sections are
  // a kanban grouping the UI does not need, and the submissions themselves are a
  // map keyed by id. Flatten it to the list this page actually renders.
  const submissions = Object.values(payload.data.submissionIdData ?? {});

  return { courseId: params.courseId, submissions };
};

export const actions = {
  grade: async ({ request, locals, cookies, params }) => {
    assertTeacher(locals);

    const form = await request.formData();
    const submissionId = String(form.get('submissionId') ?? '');
    const feedback = String(form.get('feedback') ?? '').trim();

    if (!submissionId) return fail(400, { gradeFailed: true });

    const answers: { questionId: number; points: number }[] = [];

    for (const [key, value] of form.entries()) {
      if (!key.startsWith('a_')) continue;

      const questionId = Number(key.slice(2));
      const points = Number(value);
      if (Number.isNaN(questionId) || Number.isNaN(points)) continue;

      answers.push({ questionId, points });
    }

    const total = answers.reduce((sum, answer) => sum + answer.points, 0);

    const api = authedApi(getAuthCookieHeader(cookies), locals.organizationId!);
    const response = await api.course[':courseId'].submission[':submissionId'].grades.$put({
      param: { courseId: params.courseId, submissionId },
      json: { answers, total, ...(feedback ? { feedback } : {}), statusId: 2 }
    });

    if (!response.ok) return fail(response.status, { gradeFailed: true, submissionId });

    return { graded: true, submissionId };
  }
};
