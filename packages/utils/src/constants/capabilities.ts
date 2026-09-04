import { ROLE } from './roles';

/**
 * Capabilities the app's guards check against, instead of comparing roles
 * directly. A guard that asks "can this role write assessment results?"
 * survives a new role; a guard that asks "is this role TUTOR?" needs an
 * audit of every call site each time the role table grows.
 */
export const CAPABILITY = {
  COURSE_CONTENT_WRITE: 'course:content:write',
  ASSESSMENT_PLAN: 'assessment:plan',
  /**
   * Read the grading ledger.
   *
   * Held by the three of them, and it is the **portée** that differs, not the
   * capability: an ADMIN and a STAFF read the whole organization, a TUTOR reads
   * the classes `class_teacher` gives him. A portée cannot be expressed in this
   * matrix; it is applied where the data is read (`services/assessment/scope.ts`).
   *
   * Split from ASSESSMENT_RESULT_WRITE on 4 September 2026, when the write moved
   * to the scolarité: nine routes used « peut écrire » as a laissez-passer en
   * lecture, and taking the write from the TUTOR would have blinded him.
   */
  ASSESSMENT_READ: 'assessment:read',
  /**
   * Write a mark.
   *
   * ADMIN and STAFF, never the TUTOR — the correcteur hands in the paper copies
   * and the service saisit, in both schemes (prd/scolarite/README.md § Le
   * schéma 2, révision du 4 septembre 2026). A teacher who sees an error asks
   * for a rectification; he does not correct.
   */
  ASSESSMENT_RESULT_WRITE: 'assessment:result:write',
  ASSESSMENT_AGGREGATE: 'assessment:aggregate',
  /**
   * Delete an assessment — and, by cascade, every mark reported on it.
   *
   * Deliberately split from ASSESSMENT_PLAN, which STAFF holds: planning a
   * paper and destroying a graded one are not the same act. A wrongly created
   * paper is corrected by editing it; removing one that carries marks erases
   * part of the ledger, so it stays with the ADMIN — the same line already
   * drawn for a class in CLASS_MANAGE.
   */
  ASSESSMENT_DELETE: 'assessment:delete',
  /**
   * Read the organization's students and invite new ones. Held by the
   * scolarité as much as by the teaching team: enrolling a pupil in the school
   * is its trade, and it is the only surface of the org dashboard where it
   * writes anything about a person.
   */
  AUDIENCE_MANAGE: 'audience:manage',
  /**
   * Put a student into a course. Distinct from AUDIENCE_MANAGE on purpose: the
   * access matrix gives STAFF nothing on a course, so it enrols into a class
   * (a cohort) and the class carries its own courses — never into a course it
   * picked itself.
   */
  COURSE_ENROLL: 'course:enroll',
  /**
   * Hold the school's **classes** — the cohorts bearing a `niveau`, and only
   * those. The scolarité's own object: it opens a class, reads it, and decides
   * who sits in it.
   *
   * Deliberately narrower than the cohort team predicate it sits beside. It does
   * **not** carry: a cohort without a niveau (that is a plain grouping, not a
   * class), deleting a class (destructive), naming who teaches it (that is
   * `class_teacher`, lot 4bis), attaching a course to it (that is
   * COURSE_ENROLL), nor its newsfeed and goals, which are teaching.
   *
   * This capability was written once before the `niveau` column existed and
   * immediately undone, because it would have granted every cohort of the
   * organization. See prd/espace-de-cours/plan-execution.md § F.1 corrigé.
   */
  CLASS_MANAGE: 'class:manage',
  /**
   * Name who teaches a class, and for which subject — the `class_teacher` rows.
   *
   * Split from CLASS_MANAGE, which explicitly did not carry it: seating the
   * students and staffing the class are two decisions, and only the second says
   * what a teacher will be allowed to read of the ledger. Held by the same pair
   * (ADMIN, STAFF) all the same — the scolarité staffs the classes, it is the
   * same September act as cutting the year into terms.
   */
  CLASS_TEACHER_ASSIGN: 'class:teacher:assign',
  /**
   * Lay down the timetable — create, move and cancel a séance.
   *
   * ADMIN and STAFF: the emploi du temps is the scolarité's own instrument, the
   * same September act as cutting the year into terms. **Reading it asks for no
   * capability at all**: a teacher sees his séances, a member those of his class
   * (prd/scolarite/classes-seances-assiduite.md § 5.3), and that portée is
   * applied where the rows are read.
   */
  TIMETABLE_WRITE: 'timetable:write',
  ORG_BILLING: 'org:billing'
} as const;

export type Capability = (typeof CAPABILITY)[keyof typeof CAPABILITY];

const ROLE_CAPABILITIES: Record<number, readonly Capability[]> = {
  [ROLE.ADMIN]: [
    CAPABILITY.COURSE_CONTENT_WRITE,
    CAPABILITY.ASSESSMENT_PLAN,
    CAPABILITY.ASSESSMENT_READ,
    CAPABILITY.ASSESSMENT_RESULT_WRITE,
    CAPABILITY.ASSESSMENT_AGGREGATE,
    CAPABILITY.ASSESSMENT_DELETE,
    CAPABILITY.AUDIENCE_MANAGE,
    CAPABILITY.COURSE_ENROLL,
    CAPABILITY.CLASS_MANAGE,
    CAPABILITY.CLASS_TEACHER_ASSIGN,
    CAPABILITY.TIMETABLE_WRITE,
    CAPABILITY.ORG_BILLING
  ],
  [ROLE.TUTOR]: [
    CAPABILITY.COURSE_CONTENT_WRITE,
    CAPABILITY.ASSESSMENT_READ,
    CAPABILITY.AUDIENCE_MANAGE,
    CAPABILITY.COURSE_ENROLL
  ],
  [ROLE.STAFF]: [
    CAPABILITY.ASSESSMENT_PLAN,
    CAPABILITY.ASSESSMENT_READ,
    CAPABILITY.ASSESSMENT_RESULT_WRITE,
    CAPABILITY.ASSESSMENT_AGGREGATE,
    CAPABILITY.AUDIENCE_MANAGE,
    CAPABILITY.CLASS_MANAGE,
    CAPABILITY.CLASS_TEACHER_ASSIGN,
    CAPABILITY.TIMETABLE_WRITE
  ],
  [ROLE.STUDENT]: []
};

/**
 * Returns false for `null` (no membership) and for an unknown role id —
 * a capability is only ever granted by an explicit entry above.
 */
export function hasCapability(roleId: number | null | undefined, capability: Capability): boolean {
  if (roleId === null || roleId === undefined) return false;

  return ROLE_CAPABILITIES[roleId]?.includes(capability) ?? false;
}
