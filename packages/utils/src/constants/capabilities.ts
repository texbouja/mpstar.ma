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
  ASSESSMENT_RESULT_WRITE: 'assessment:result:write',
  ASSESSMENT_AGGREGATE: 'assessment:aggregate',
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
  ORG_BILLING: 'org:billing'
} as const;

export type Capability = (typeof CAPABILITY)[keyof typeof CAPABILITY];

const ROLE_CAPABILITIES: Record<number, readonly Capability[]> = {
  [ROLE.ADMIN]: [
    CAPABILITY.COURSE_CONTENT_WRITE,
    CAPABILITY.ASSESSMENT_PLAN,
    CAPABILITY.ASSESSMENT_RESULT_WRITE,
    CAPABILITY.ASSESSMENT_AGGREGATE,
    CAPABILITY.AUDIENCE_MANAGE,
    CAPABILITY.COURSE_ENROLL,
    CAPABILITY.ORG_BILLING
  ],
  [ROLE.TUTOR]: [
    CAPABILITY.COURSE_CONTENT_WRITE,
    CAPABILITY.ASSESSMENT_RESULT_WRITE,
    CAPABILITY.AUDIENCE_MANAGE,
    CAPABILITY.COURSE_ENROLL
  ],
  [ROLE.STAFF]: [CAPABILITY.ASSESSMENT_PLAN, CAPABILITY.ASSESSMENT_AGGREGATE, CAPABILITY.AUDIENCE_MANAGE],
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
