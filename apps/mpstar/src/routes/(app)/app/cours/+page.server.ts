import { authedApi } from '$lib/server/api';
import { getAuthCookieHeader } from '$lib/server/session';
import { isTeacher } from '$lib/server/guards';

/**
 * The course list, asked differently per role: everything the organization runs
 * for the teaching team, only what you are enrolled in for a student.
 */
export const load = async ({ locals, cookies }) => {
  const api = authedApi(getAuthCookieHeader(cookies), locals.organizationId!);

  if (isTeacher(locals.roleId)) {
    const response = await api.organization.courses.$get({ query: { limit: '100' } });
    const payload = response.ok ? await response.json() : null;

    return { courses: payload && payload.success ? payload.data : [], canCreate: true };
  }

  const response = await api.organization.courses.enrolled.$get();
  const payload = response.ok ? await response.json() : null;

  return { courses: payload && payload.success ? payload.data : [], canCreate: false };
};
