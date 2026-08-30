/**
 * The site header is rendered on every page, signed in or not, so it needs to
 * know who is looking. `hooks.server.ts` has already resolved the session; this
 * only narrows it to what the header actually shows.
 */
export const load = ({ locals }) => {
  const user = locals.user;

  return {
    viewer: user ? { name: user.name || user.email } : null,
    hasOrganization: Boolean(locals.organizationId)
  };
};
