import { authedApi } from '$lib/server/api';
import { getAuthCookieHeader } from '$lib/server/session';
import { isTeacher } from '$lib/server/guards';

/**
 * Role-aware home.
 *
 * A teacher opens on the classes they are responsible for; a student opens on
 * the courses they are enrolled in. Same route, different question asked of the
 * API — which keeps `/app` a stable landing target for redirects and guards.
 */
export const load = async ({ locals, cookies }) => {
  const api = authedApi(getAuthCookieHeader(cookies), locals.organizationId!);

  if (isTeacher(locals.roleId)) {
    const response = await api.cohort.$get({ query: { organizationId: locals.organizationId! } });
    const payload = response.ok ? await response.json() : null;
    const cohorts = payload && payload.success ? payload.data : [];

    // Courses hang off each class, so they are fetched per cohort. Sequential
    // while the count is small; batch it if a centre ever runs dozens.
    const classes = await Promise.all(
      cohorts.map(async (cohort) => {
        const courses = await api.cohort[':cohortId'].courses.$get({ param: { cohortId: cohort.id } });
        const coursePayload = courses.ok ? await courses.json() : null;

        return { ...cohort, courses: coursePayload && coursePayload.success ? coursePayload.data : [] };
      })
    );

    return { kind: 'teacher' as const, classes };
  }

  const response = await api.organization.courses.enrolled.$get();
  const payload = response.ok ? await response.json() : null;

  return { kind: 'student' as const, courses: payload && payload.success ? payload.data : [] };
};
