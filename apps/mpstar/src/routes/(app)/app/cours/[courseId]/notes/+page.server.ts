import { authedApi } from '$lib/server/api';
import { error } from '@sveltejs/kit';
import { getAuthCookieHeader } from '$lib/server/session';
import { requireTeacher } from '$lib/server/guards';

/**
 * The class gradebook: every student against every exercise.
 *
 * The API returns three pieces — the exercises with their total points, the
 * students, and a `student → exercise → mark` map. They are kept apart here
 * rather than pre-joined into rows, because a sparse map is exactly what a
 * gradebook is: most cells are empty until work is handed in.
 */
export const load = async ({ params, locals, cookies }) => {
  requireTeacher(locals);

  const api = authedApi(getAuthCookieHeader(cookies), locals.organizationId!);
  const response = await api.course[':courseId'].mark.gradebook.$get({
    param: { courseId: params.courseId }
  });

  if (!response.ok) error(response.status, 'Impossible de charger le carnet de notes');

  const payload = await response.json();
  if (!payload.success) error(500, 'Impossible de charger le carnet de notes');

  return {
    courseId: params.courseId,
    exercises: payload.data.exercises ?? [],
    students: payload.data.students ?? [],
    marks: payload.data.studentMarksByExerciseId ?? {}
  };
};
