import { browser, dev } from '$app/environment';
import { derived, writable } from 'svelte/store';
import merge from 'lodash/merge';

import type { AccountOrg } from '$features/app/types';
import type { OrgTeamMember } from '../types/org';
import {
  canUseBasicAuthSettings,
  canUsePublicApi,
  getStudentLimit,
  isOrgOnFreePlan,
  isResourceLimitReached,
  PLAN
} from '@cio/utils/plans';
import { PUBLIC_IS_SELFHOSTED } from '$env/static/public';
import { BRAND_ROOT_DOMAIN, CAPABILITY, hasCapability, ROLE, TENANT_ROOT_DOMAIN } from '@cio/utils/constants';
import { STEPS } from '../constants/quiz';
import type { Writable } from 'svelte/store';

/** Deep-merge with this when hydrating an org from the API so nested `customization` keys stay stable. */
export const DEFAULT_ORG_CUSTOMIZATION = {
  apps: { poll: true, comments: true },
  course: { grading: true, newsfeed: true },
  dashboard: { exercise: true, community: true, bannerText: '', bannerImage: '' },
  auth: { backgroundImage: '' }
} as NonNullable<AccountOrg['customization']>;

export function mergeAccountOrgFromServer(org: AccountOrg): AccountOrg {
  return {
    ...org,
    customization: merge({}, DEFAULT_ORG_CUSTOMIZATION, org.customization ?? {}) as AccountOrg['customization']
  };
}

export const orgs = writable<AccountOrg[]>([]);

export const currentOrg: Writable<AccountOrg> = writable({
  avatarUrl: '',
  createdAt: '',
  customCode: '',
  customDomain: '',
  customization: {
    ...DEFAULT_ORG_CUSTOMIZATION
  },
  disableEmailPassword: false,
  disableGoogleAuth: false,
  disableSignup: false,
  disableSignupMessage: '',
  favicon: '',
  id: '',
  isCustomDomainVerified: false,
  isRestricted: false,
  landingpage: {},
  name: '',
  parentOrganizationId: null,
  plans: [],
  readOnlyUntil: null,
  memberId: 0,
  roleId: 0,
  settings: {},
  siteName: '',
  theme: ''
});

export const isSecondaryWorkspace = derived(currentOrg, ($currentOrg) => Boolean($currentOrg.parentOrganizationId));

export const isPrimaryWorkspace = derived(
  currentOrg,
  ($currentOrg) => Boolean($currentOrg.id) && !$currentOrg.parentOrganizationId
);
export const orgTeam = writable<OrgTeamMember[]>([]);
export const isOrgAdmin = derived(currentOrg, ($currentOrg) => {
  if ($currentOrg.roleId === 0) return null;

  return $currentOrg.roleId === ROLE.ADMIN;
});

/** True when the user can manage an org (admin dashboard), not a student-only member. */
export function isOrgManagerRole(roleId: number): boolean {
  return roleId === ROLE.ADMIN || roleId === ROLE.TUTOR;
}

/** Orgs where the user is ADMIN or TUTOR — eligible for the admin org switcher. */
export const managedOrgs = derived(orgs, ($orgs) => $orgs.filter((org) => isOrgManagerRole(org.roleId)));

export const isOrgTeamMember = derived(currentOrg, ($currentOrg) => {
  if ($currentOrg.roleId === 0) return null;

  return isOrgManagerRole($currentOrg.roleId);
});

/**
 * Capabilities, mirrored from the API's capability matrix
 * (`@cio/utils/constants`). The dashboard checks the same predicate the routes
 * do, so a STAFF sees exactly what a STAFF can call — never a named role.
 */
export const canWriteCourseContent = derived(currentOrg, ($currentOrg) =>
  hasCapability($currentOrg.roleId, CAPABILITY.COURSE_CONTENT_WRITE)
);
export const canPlanAssessments = derived(currentOrg, ($currentOrg) =>
  hasCapability($currentOrg.roleId, CAPABILITY.ASSESSMENT_PLAN)
);
/**
 * Reading the grading ledger — ADMIN, STAFF and TUTOR alike. What differs is the
 * portée, applied by the API: a teacher is answered with his classes and nothing
 * else, so no screen has to know that rule.
 */
export const canReadLedger = derived(currentOrg, ($currentOrg) =>
  hasCapability($currentOrg.roleId, CAPABILITY.ASSESSMENT_READ)
);
export const canReportMarks = derived(currentOrg, ($currentOrg) =>
  hasCapability($currentOrg.roleId, CAPABILITY.ASSESSMENT_RESULT_WRITE)
);
export const canAggregateAssessments = derived(currentOrg, ($currentOrg) =>
  hasCapability($currentOrg.roleId, CAPABILITY.ASSESSMENT_AGGREGATE)
);
/**
 * Deleting an assessment, marks and all. Narrower than planning one on purpose:
 * a STAFF opens and corrects the papers, an ADMIN is the only one who destroys.
 */
export const canDeleteAssessments = derived(currentOrg, ($currentOrg) =>
  hasCapability($currentOrg.roleId, CAPABILITY.ASSESSMENT_DELETE)
);
/**
 * Reading the organization's students and inviting new ones. Held by the
 * scolarité as well as by the teaching team.
 */
export const canManageAudience = derived(currentOrg, ($currentOrg) =>
  hasCapability($currentOrg.roleId, CAPABILITY.AUDIENCE_MANAGE)
);
/** Putting a student into a course of one's own choosing — not the scolarité's. */
export const canEnrollInCourses = derived(currentOrg, ($currentOrg) =>
  hasCapability($currentOrg.roleId, CAPABILITY.COURSE_ENROLL)
);
/**
 * Holding the school's classes — the cohorts bearing a niveau, never the cohorts
 * in general. Deliberately narrower than the cohort screens, which stay with the
 * teaching team.
 */
export const canManageClasses = derived(currentOrg, ($currentOrg) =>
  hasCapability($currentOrg.roleId, CAPABILITY.CLASS_MANAGE)
);
/**
 * Laying the timetable down — the scolarité's instrument. **Reading it needs no
 * capability**: a teacher sees his hours and a member those of his class, and
 * the API cuts what each of them is answered.
 */
export const canWriteTimetable = derived(currentOrg, ($currentOrg) =>
  hasCapability($currentOrg.roleId, CAPABILITY.TIMETABLE_WRITE)
);
/** Naming who teaches a class, and for which subject — the scolarité staffs, the teacher is staffed. */
export const canAssignClassTeachers = derived(currentOrg, ($currentOrg) =>
  hasCapability($currentOrg.roleId, CAPABILITY.CLASS_TEACHER_ASSIGN)
);
/**
 * Whether the "Scolarité" section is reachable at all — reading the ledger is
 * enough.
 *
 * It used to be « plan or report or aggregate », which was the same set of
 * people until the write moved to the scolarité on 4 September 2026. The day a
 * TUTOR stopped holding `assessment:result:write`, that formula quietly took
 * the whole section away from him — the very person the read capability was
 * split for. Read is the right question, and the only one.
 */
export const canAccessScolarite = canReadLedger;

const getActivePlan = (org: AccountOrg) => {
  return org.plans.find((p) => p.isActive);
};

export const currentOrgPlan = derived(currentOrg, ($currentOrg) => getActivePlan($currentOrg));

export const currentOrgPath = derived(currentOrg, ($currentOrg) =>
  $currentOrg.siteName ? `/org/${$currentOrg.siteName}` : '#'
);

type OrgPublicOrigin = Pick<AccountOrg, 'customDomain' | 'isCustomDomainVerified' | 'siteName'>;

/**
 * Admin dashboard origin (`app.mpstar.ma` in cloud). Use for team invite links
 * and other admin-only URLs — not student-facing tenant pages.
 */
export function getAppOrigin(): string {
  if (PUBLIC_IS_SELFHOSTED === 'true' || dev) {
    return browser ? window.location.origin : '';
  }

  return `https://app.${BRAND_ROOT_DOMAIN}`;
}

/**
 * Public origin for an org's tenant site (student LMS, public course pages, login-link handoff).
 * Self-hosted uses the current deployment URL. On cloud, verified custom domains win over the
 * admin host so `app.mpstar.ma` still hands off to the org's `example.com` tenant site.
 */
export function getOrgPublicOrigin(org: OrgPublicOrigin): string {
  if (PUBLIC_IS_SELFHOSTED === 'true') {
    return browser ? window.location.origin : '';
  }

  if (org.customDomain && org.isCustomDomainVerified) {
    return `https://${org.customDomain}`;
  }

  if (dev && browser) {
    return window.location.origin;
  }

  if (org.siteName) {
    return `https://${org.siteName}.${TENANT_ROOT_DOMAIN}`;
  }

  return browser ? window.location.origin : '';
}

/** Absolute URL on an org's public tenant site (e.g. `/lms`, `/course/{slug}`). Client-only. */
export function getOrgPublicUrl(org: OrgPublicOrigin, pathname = '/'): string {
  if (!browser) {
    return pathname;
  }

  const origin = getOrgPublicOrigin(org);
  if (!origin) {
    return pathname;
  }

  const url = new URL(pathname, origin);

  if (window.location.host.includes('localhost') && org.siteName) {
    url.searchParams.set('org', org.siteName);
  }

  return url.toString();
}

export const currentOrgDomain = derived(currentOrg, ($currentOrg) => getOrgPublicOrigin($currentOrg));

export const isFreePlan = derived(currentOrg, ($currentOrg) =>
  isOrgOnFreePlan({
    plans: $currentOrg.plans,
    isSelfHosted: PUBLIC_IS_SELFHOSTED === 'true',
    orgId: $currentOrg.id
  })
);

export const isEnterprisePlan = derived(currentOrg, ($currentOrg) => {
  if (PUBLIC_IS_SELFHOSTED === 'true') return true;

  const plan = getActivePlan($currentOrg);

  return plan?.planName === PLAN.ENTERPRISE;
});

export const hasPublicApiAccess = derived(currentOrg, ($currentOrg) => {
  const plan = getActivePlan($currentOrg);

  return canUsePublicApi(plan?.planName, PUBLIC_IS_SELFHOSTED === 'true');
});

export const hasBasicAuthSettingsAccess = derived(currentOrg, ($currentOrg) => {
  const plan = getActivePlan($currentOrg);

  return canUseBasicAuthSettings(plan?.planName, PUBLIC_IS_SELFHOSTED === 'true');
});

export const currentOrgMaxAudience = derived(currentOrgPlan, ($plan) => {
  const limit = getStudentLimit($plan?.planName);
  return Number.isFinite(limit) ? limit : Number.MAX_SAFE_INTEGER;
});

/**
 * Per-resource org usage + limits delivered by `/account` (admin/tutor only).
 * `studentUsage`/`isStudentLimitReached` are convenience selectors; generic
 * consumers can read `$currentOrgLimits.<resource>` with `isResourceLimitReached`.
 */
export const currentOrgLimits = derived(currentOrg, ($currentOrg) => $currentOrg.limits ?? {});

export const studentUsage = derived(currentOrg, ($currentOrg) => $currentOrg.limits?.students);

export const isStudentLimitReached = derived(currentOrg, ($currentOrg) =>
  isResourceLimitReached($currentOrg.limits?.students)
);

// Quiz
export const createQuizModal = writable({
  open: false,
  openEdit: false,
  title: '',
  id: null
});

export const deleteModal = writable({
  id: null,
  open: false,
  isQuestion: false
});

interface QuizOption {
  id: number;
  label: string;
  isCorrect: boolean;
}

interface QuizQuestion {
  id: number;
  label: string;
  type: string;
  options: QuizOption[];
}

interface QuizStore {
  uuid: string;
  title: string;
  questions: QuizQuestion[];
  timelimit: string;
  theme: string;
  pin: string;
}

export const quizStore = writable<QuizStore>({
  uuid: '',
  title: '',
  questions: [],
  timelimit: '10s',
  theme: 'standard',
  pin: ''
});

export const playQuizStore = writable({
  step: STEPS.CONNECT_TO_PLAY
});
