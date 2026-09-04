import type {
  BulletinSuccess,
  ListAcademicTermsSuccess,
  ListGridsSuccess,
  ListLedgerClassesSuccess,
  ListSubjectsSuccess
} from '$features/assessment/utils/types';
import { classroomio, getApiHeaders } from '$lib/utils/services/api';
import { safeServerApi } from '$lib/utils/services/api/server';
import { redirect } from '@sveltejs/kit';

const EMPTY_BULLETIN = {
  students: [],
  perAssessment: [],
  perSubject: [],
  general: null,
  termId: null,
  cohortId: null,
  gridId: null
};

export const load = async ({ parent, cookies, params }) => {
  const { orgId } = await parent();

  if (!orgId) {
    return {
      initialBulletin: EMPTY_BULLETIN,
      terms: [],
      currentTermId: null,
      cohorts: [],
      grids: [],
      subjects: [],
      orgSlug: params.slug
    };
  }

  const headers = getApiHeaders(cookies, orgId);
  const termsResult = await safeServerApi<ListAcademicTermsSuccess>(() =>
    classroomio.assessment.terms.$get(undefined, headers)
  );

  // The section is capability-gated (ADMIN, STAFF, TUTOR). Anyone else who
  // guesses the URL is sent back to the org home rather than shown an error.
  if (!termsResult.ok && (termsResult.status === 401 || termsResult.status === 403)) {
    throw redirect(302, `/org/${params.slug}`);
  }

  const terms = termsResult.ok ? termsResult.body.data.terms : [];
  const currentTermId = termsResult.ok ? termsResult.body.data.currentTermId : null;

  // Invariant 12: the first reading is already bounded. Opening on the current
  // term — or the last closed one — rather than on the whole year is the
  // difference between a bulletin and a number nobody asked for.
  const openingTermId = currentTermId ?? terms.at(-1)?.id;

  const [bulletinResult, cohortsResult, gridsResult, subjectsResult] = await Promise.all([
    safeServerApi<BulletinSuccess>(() =>
      classroomio.assessment.bulletin.$get({ query: openingTermId ? { termId: openingTermId } : {} }, headers)
    ),
    // The ledger's classes, not the organization's cohorts: a filter must not
    // offer a class the bulletin would answer 404 on.
    safeServerApi<ListLedgerClassesSuccess>(() => classroomio.assessment.classes.$get(undefined, headers)),
    safeServerApi<ListGridsSuccess>(() => classroomio.assessment.grids.$get(undefined, headers)),
    safeServerApi<ListSubjectsSuccess>(() => classroomio.assessment.subjects.$get(undefined, headers))
  ]);

  return {
    initialBulletin: bulletinResult.ok ? bulletinResult.body.data : EMPTY_BULLETIN,
    terms,
    currentTermId,
    cohorts: cohortsResult.ok ? cohortsResult.body.data : [],
    grids: gridsResult.ok ? gridsResult.body.data : [],
    subjects: subjectsResult.ok ? subjectsResult.body.data : [],
    orgSlug: params.slug
  };
};
