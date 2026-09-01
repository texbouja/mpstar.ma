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
  ORG_BILLING: 'org:billing'
} as const;

export type Capability = (typeof CAPABILITY)[keyof typeof CAPABILITY];

const ROLE_CAPABILITIES: Record<number, readonly Capability[]> = {
  [ROLE.ADMIN]: [
    CAPABILITY.COURSE_CONTENT_WRITE,
    CAPABILITY.ASSESSMENT_PLAN,
    CAPABILITY.ASSESSMENT_RESULT_WRITE,
    CAPABILITY.ASSESSMENT_AGGREGATE,
    CAPABILITY.ORG_BILLING
  ],
  [ROLE.TUTOR]: [CAPABILITY.COURSE_CONTENT_WRITE, CAPABILITY.ASSESSMENT_RESULT_WRITE],
  [ROLE.STAFF]: [CAPABILITY.ASSESSMENT_PLAN, CAPABILITY.ASSESSMENT_AGGREGATE],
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
