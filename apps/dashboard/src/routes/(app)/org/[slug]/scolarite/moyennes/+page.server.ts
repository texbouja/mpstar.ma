import type { AssessmentLedgerSuccess } from '$features/assessment/utils/types';
import { classroomio, getApiHeaders } from '$lib/utils/services/api';
import { safeServerApi } from '$lib/utils/services/api/server';
import { redirect } from '@sveltejs/kit';

const EMPTY_LEDGER = { assessments: [], results: [] };

export const load = async ({ parent, cookies, params }) => {
  const { orgId } = await parent();

  if (!orgId) {
    return { initialLedger: EMPTY_LEDGER, orgSlug: params.slug };
  }

  const result = await safeServerApi<AssessmentLedgerSuccess>(() =>
    classroomio.assessment.ledger.$get(undefined, getApiHeaders(cookies, orgId))
  );

  if (!result.ok && (result.status === 401 || result.status === 403)) {
    throw redirect(302, `/org/${params.slug}`);
  }

  return {
    initialLedger: result.ok ? result.body.data : EMPTY_LEDGER,
    orgSlug: params.slug
  };
};
