import { CAPABILITY, hasCapability } from '@cio/utils/constants';

import { type ClassRow, listClassesByOrg, listCohortIdsForTeacher } from '@cio/db/queries/cohort';

/**
 * How much of the grading ledger one reader sees.
 *
 * `assessment:read` says *whether* someone reads the ledger; it cannot say *how
 * much* — a capability is a role predicate, and « les classes dont il a la
 * charge » is a fact about rows. So the portée lives here, applied where the
 * data is fetched, exactly as `requireClass` applies the class rule in the
 * cohort service (prd/scolarite/classes-seances-assiduite.md § Lot 4ter).
 */

/** Who is reading, as the routes hand it over: the session profile and its role in this org. */
export interface LedgerViewer {
  profileId: string;
  roleId: number | undefined;
}

/**
 * The classes this reader may see, or `null` when he sees everything.
 *
 * `null` is not "no class": it is the absence of a restriction, and the callers
 * are written so that forgetting to handle it hides nothing by accident. Whoever
 * aggregates the ledger — ADMIN, STAFF — reads the whole organization; anyone
 * else reads what `class_teacher` gives him, which is an empty set when he holds
 * no class.
 */
export async function visibleCohortIdsForViewer(
  viewer: LedgerViewer,
  organizationId: string
): Promise<Set<string> | null> {
  if (hasCapability(viewer.roleId, CAPABILITY.ASSESSMENT_AGGREGATE)) return null;

  const cohortIds = await listCohortIdsForTeacher(viewer.profileId, organizationId);

  return new Set(cohortIds);
}

/**
 * Whether a paper falls inside a reader's portée.
 *
 * A paper that targets **no class at all** is invisible to a restricted reader,
 * and that is deliberate: nothing attaches it to him. It stays visible to the
 * scolarité, which is who can fix it by naming its classes.
 */
export function isAssessmentVisible(cohortIds: string[], visibleCohortIds: Set<string> | null): boolean {
  if (visibleCohortIds === null) return true;

  return cohortIds.some((cohortId) => visibleCohortIds.has(cohortId));
}

/**
 * The classes this reader may draw the ledger on.
 *
 * Every screen that filters by class reads it here rather than the org-wide
 * cohort list: a teacher offered a class he does not hold would pick it, and be
 * answered 404 by the bulletin — a filter that proposes what it cannot show is
 * worse than a shorter filter. The scolarité gets every class of the
 * organization, which is what `listClassesByOrg` already returns.
 */
export async function listReadableClassesService(organizationId: string, viewer: LedgerViewer): Promise<ClassRow[]> {
  const classes = await listClassesByOrg(organizationId);
  const visibleCohortIds = await visibleCohortIdsForViewer(viewer, organizationId);

  if (visibleCohortIds === null) return classes;

  return classes.filter((klass) => visibleCohortIds.has(klass.id));
}
