export const ROLE = {
  ADMIN: 1,
  TUTOR: 2,
  STUDENT: 3,
  STAFF: 4
} as const;

/**
 * Roles an organization hands out from its team settings — everyone but the
 * student, who joins through a course or the audience import. Order is the one
 * the invite selector renders.
 */
export const ORG_TEAM_INVITE_ROLES = [ROLE.ADMIN, ROLE.TUTOR, ROLE.STAFF] as const;

export function isOrgTeamInviteRole(roleId: number): boolean {
  return (ORG_TEAM_INVITE_ROLES as readonly number[]).includes(roleId);
}
