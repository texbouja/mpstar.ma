import { error, fail } from '@sveltejs/kit';

import { assertAdmin, isAdmin } from '$lib/server/guards';
import { authedApi } from '$lib/server/api';
import { getAuthCookieHeader } from '$lib/server/session';

/**
 * One class: who is in it, and which courses it studies.
 *
 * Attaching a course here is what gives the class's teachers access to it —
 * `addCourseToCohortService` propagates the team onto the course group. The two
 * actions are therefore the whole point of the screen, not conveniences.
 */
function clientFor(locals: App.Locals, cookies: Parameters<typeof getAuthCookieHeader>[0]) {
  return authedApi(getAuthCookieHeader(cookies), locals.organizationId!);
}

export const load = async ({ params, locals, cookies }) => {
  const api = clientFor(locals, cookies);
  const { cohortId } = params;

  const [cohortRes, membersRes, coursesRes, orgCoursesRes] = await Promise.all([
    api.cohort[':cohortId'].$get({ param: { cohortId } }),
    api.cohort[':cohortId'].members.$get({ param: { cohortId } }),
    api.cohort[':cohortId'].courses.$get({ param: { cohortId } }),
    api.organization.courses.$get({ query: { limit: '100' } })
  ]);

  if (cohortRes.status === 404) error(404, 'Classe introuvable');
  if (!cohortRes.ok) error(cohortRes.status, 'Impossible de charger la classe');

  const cohort = await cohortRes.json();
  if (!cohort.success) error(500, 'Impossible de charger la classe');

  const members = membersRes.ok ? await membersRes.json() : null;
  const courses = coursesRes.ok ? await coursesRes.json() : null;
  const orgCourses = orgCoursesRes.ok ? await orgCoursesRes.json() : null;

  const attached = courses && courses.success ? courses.data : [];
  const attachedIds = new Set(attached.map((entry) => entry.courseId));

  return {
    cohort: cohort.data,
    members: members && members.success ? members.data : [],
    courses: attached,
    // Only courses not already attached — offering one twice would just 409.
    availableCourses:
      orgCourses && orgCourses.success ? orgCourses.data.filter((course) => !attachedIds.has(course.id)) : [],
    canManage: isAdmin(locals.roleId)
  };
};

export const actions = {
  addMember: async ({ params, request, locals, cookies }) => {
    assertAdmin(locals);

    const form = await request.formData();
    const email = String(form.get('email') ?? '').trim();
    const roleId = Number(form.get('roleId'));

    if (!email || (roleId !== 2 && roleId !== 3)) {
      return fail(400, { memberInvalid: true });
    }

    const api = clientFor(locals, cookies);
    const response = await api.cohort[':cohortId'].members.$post({
      param: { cohortId: params.cohortId },
      json: { members: [{ email, roleId }] }
    });

    if (!response.ok) return fail(response.status, { memberFailed: true });

    return { memberAdded: true };
  },

  /**
   * Creates a course and attaches it to this class in one step.
   *
   * The API has no combined endpoint, so the two calls are chained here. That is
   * deliberate: the prépa model is one course per (matière × classe), so a course
   * that exists without a class is a loose end nobody asked for. If the attach
   * fails the course still exists — reported rather than silently orphaned.
   */
  createCourse: async ({ params, request, locals, cookies }) => {
    assertAdmin(locals);

    const form = await request.formData();
    const title = String(form.get('title') ?? '').trim();
    const description = String(form.get('description') ?? '').trim();

    if (!title) return fail(400, { courseTitleMissing: true });

    const api = clientFor(locals, cookies);
    const created = await api.course.$post({
      json: {
        title,
        description: description || title,
        type: 'SELF_PACED',
        organizationId: locals.organizationId!
      }
    });

    if (!created.ok) return fail(created.status, { courseCreateFailed: true });

    const payload = await created.json();
    if (!payload.success) return fail(500, { courseCreateFailed: true });

    const attached = await api.cohort[':cohortId'].courses.$post({
      param: { cohortId: params.cohortId },
      json: { courseId: payload.data.course.id }
    });

    if (!attached.ok) return fail(attached.status, { courseCreatedNotAttached: true });

    return { courseCreated: true };
  },

  attachCourse: async ({ params, request, locals, cookies }) => {
    assertAdmin(locals);

    const form = await request.formData();
    const courseId = String(form.get('courseId') ?? '');

    if (!courseId) return fail(400, { courseInvalid: true });

    const api = clientFor(locals, cookies);
    const response = await api.cohort[':cohortId'].courses.$post({
      param: { cohortId: params.cohortId },
      json: { courseId }
    });

    if (!response.ok) return fail(response.status, { courseFailed: true });

    return { courseAttached: true };
  }
};
