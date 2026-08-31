import { ROLE } from '@cio/utils/constants';
import { getCourseGroupId, getOrgIdByCourseId } from '@cio/db/queries/course';
import {
  getGroupMemberIdByCourseAndProfile,
  getGroupMemberIdByGroupAndProfile,
  insertGroupMembersOnConflictDoNothing
} from '@cio/db/queries/group';
import { getUserOrgRole } from '@cio/db/queries/organization';

/**
 * The course membership a contribution has to be attributed to, created for staff
 * who do not have one yet.
 *
 * `courseMemberMiddleware` admits an organization ADMIN to any course in their
 * organization without a `groupmember` row. But everything a member *writes* —
 * lesson comments, newsfeed comments — is keyed by `groupmember_id`, the only
 * identity those tables carry. An admin therefore walked past the door and was
 * turned away at the desk with a 403, on a course they administer.
 *
 * Backfilling the membership rather than loosening the column keeps attribution
 * honest: the contribution belongs to a real member, joins to a profile for
 * display, and still resolves when the author is looked up later. It is the move
 * `ensureProgramCourseAccess` already makes for program-derived access.
 *
 * The row is visible — staff who comment appear in the course's People list with
 * the role they hold in the organization. That is the intended reading, not a
 * side effect to hide: they are part of this course's team.
 *
 * Returns null when the profile is neither a member nor staff of the course's
 * organization; callers refuse on null.
 */
export async function resolveCourseGroupMemberId(
  courseId: string,
  profileId: string,
  email?: string
): Promise<string | null> {
  const existingMemberId = await getGroupMemberIdByCourseAndProfile(courseId, profileId);
  if (existingMemberId) return existingMemberId;

  const organizationId = await getOrgIdByCourseId(courseId);
  if (!organizationId) return null;

  const orgRoleId = await getUserOrgRole(organizationId, profileId);
  if (orgRoleId !== ROLE.ADMIN && orgRoleId !== ROLE.TUTOR) return null;

  const groupId = await getCourseGroupId(courseId);
  if (!groupId) return null;

  await insertGroupMembersOnConflictDoNothing([{ groupId, roleId: orgRoleId, profileId, email }]);

  // Read the membership back instead of trusting the insert: `groupmember` also
  // carries a unique (group_id, email), so a pending invitation on this address —
  // a row that has no profile attached yet — turns the insert into a no-op.
  // Resolving by profile is what actually says whether this person now has a
  // membership, and null still means refuse.
  return getGroupMemberIdByGroupAndProfile(groupId, profileId);
}
