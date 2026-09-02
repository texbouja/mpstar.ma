import { CAPABILITY, hasCapability } from './capabilities';

/**
 * Who a profile is *to one course*. A role in the organization says nothing on
 * its own: the subject of every course permission is the pair (organization
 * role, relation to this course).
 *
 * The db layer resolves it in a single query — `getCourseAccess` in
 * `@cio/db/queries/group`. This module holds the matrix that reads it, so a
 * service, a middleware and a test all consult the same table.
 *
 * See `prd/espace-de-cours/plan-execution.md` § Le modèle.
 */
export type CourseRelation = {
  /** ADMIN or TUTOR of the course's group — the teacher who owns the content. */
  isTeamMember: boolean;
  /** ADMIN of the organization owning the course, team membership aside. */
  isOrgAdmin: boolean;
  /** Any role in the course's group, students included. */
  isCourseMember: boolean;
  /** Role in the course's organization, `null` when there is no membership. */
  orgRoleId: number | null;
};

/**
 * The three gates. A fourth class of route — a learner's own production, such
 * as a submission or a comment — has no gate of its own: it is open to any
 * course member, and the service binds the row to its author.
 */
export const COURSE_GATE = {
  /** Course content and the people list: everyone with a reason to be here. */
  READ: 'read',
  /** Creating, changing or deleting course content: the team, and only it. */
  WRITE: 'write',
  /** Composing the course team: the team, plus the organization's admin. */
  ADMINISTER: 'administer'
} as const;

export type CourseGate = (typeof COURSE_GATE)[keyof typeof COURSE_GATE];

/**
 * Per-student data — marks, submissions, compliance records — is never a
 * yes/no: everyone gets an answer, and the answer differs. Teachers and
 * organization admins read the whole course; a learner reads their own rows.
 */
export type CourseDataScope = 'all' | 'own' | 'none';

/**
 * The access matrix, as a function.
 *
 * Writing course content takes **both** halves: the organization role is a
 * ceiling (`COURSE_CONTENT_WRITE`, which STAFF and STUDENT never hold) and the
 * team row is the key. Neither alone opens the door — which is why a STAFF
 * added to a course team by accident still writes nothing, and why an
 * organization admin becomes an author only by giving themselves a team row,
 * a traced act.
 */
export function courseGateAllows(gate: CourseGate, relation: CourseRelation): boolean {
  switch (gate) {
    case COURSE_GATE.READ:
      return relation.isCourseMember || relation.isOrgAdmin;
    case COURSE_GATE.WRITE:
      return relation.isTeamMember && hasCapability(relation.orgRoleId, CAPABILITY.COURSE_CONTENT_WRITE);
    case COURSE_GATE.ADMINISTER:
      return relation.isTeamMember || relation.isOrgAdmin;
    default:
      return false;
  }
}

/** Which per-student rows this subject may read. */
export function courseDataScope(relation: CourseRelation): CourseDataScope {
  if (relation.isTeamMember || relation.isOrgAdmin) return 'all';

  if (relation.isCourseMember) return 'own';

  return 'none';
}

/**
 * True when the subject holds a team row but the organization ceiling refuses
 * the write anyway — a state that should not occur, and that leaves a teacher
 * silently unable to edit their own course. Callers log it; they never grant on
 * it. A profile in this state needs an organization membership, not a widened
 * gate.
 */
export function isCeilingRefusal(relation: CourseRelation): boolean {
  return relation.isTeamMember && !hasCapability(relation.orgRoleId, CAPABILITY.COURSE_CONTENT_WRITE);
}
