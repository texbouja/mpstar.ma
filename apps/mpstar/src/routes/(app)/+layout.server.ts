import { isAdmin, isStudent, isTeacher } from '$lib/server/guards';

/**
 * Everything under `(app)` is behind a session — `hooks.server.ts` guarantees it,
 * so the non-null assertions are safe rather than optimistic.
 *
 * The role flags are computed once here so navigation and pages read booleans
 * instead of comparing role ids, which is where off-by-one mistakes hide.
 */
export const load = async ({ locals }) => {
  return {
    user: locals.user!,
    organizationId: locals.organizationId!,
    roleId: locals.roleId!,
    isAdmin: isAdmin(locals.roleId),
    isTeacher: isTeacher(locals.roleId),
    isStudent: isStudent(locals.roleId)
  };
};
