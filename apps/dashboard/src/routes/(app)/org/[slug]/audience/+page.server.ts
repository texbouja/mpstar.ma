import type { InferResponseType } from '$lib/utils/services/api';
import { classroomio, getApiHeaders } from '$lib/utils/services/api';
import { safeServerApi } from '$lib/utils/services/api/server';
import {
  DEFAULT_ORG_AUDIENCE_QUERY,
  getAudienceQueryFromSearchParams,
  toAudienceRequestQuery
} from '$lib/features/org/utils/audience-query-utils';
import type { OrganizationAudienceSuccess } from '$lib/features/org/utils/types';
import { redirect } from '@sveltejs/kit';

type GetOrganizationCoursesRequest = typeof classroomio.organization.courses.$get;
type GetOrganizationCoursesSuccess = Extract<InferResponseType<GetOrganizationCoursesRequest>, { success: true }>;

export const load = async ({ parent, cookies, url, params }) => {
  const { orgId } = await parent();

  if (!orgId) {
    return {
      audience: [],
      pagination: null,
      query: DEFAULT_ORG_AUDIENCE_QUERY,
      courses: []
    };
  }

  const headers = getApiHeaders(cookies, orgId);
  const query = getAudienceQueryFromSearchParams(url.searchParams);

  const [audienceResult, coursesResult] = await Promise.all([
    safeServerApi<OrganizationAudienceSuccess>(() =>
      classroomio.organization.audience.$get({ query: toAudienceRequestQuery(query)! }, headers)
    ),
    safeServerApi<GetOrganizationCoursesSuccess>(() =>
      classroomio.organization.courses.$get({ query: { tags: undefined } }, headers)
    )
  ]);

  // The audience is capability-gated (AUDIENCE_MANAGE: ADMIN, TUTOR, STAFF).
  // Anyone else who reaches the URL is sent back to the org home instead of
  // being shown an empty roster, which reads as "no students" rather than
  // "not for you". The org home then forwards them to the section they hold.
  if (!audienceResult.ok && (audienceResult.status === 401 || audienceResult.status === 403)) {
    throw redirect(302, `/org/${params.slug}`);
  }

  if (!audienceResult.ok) {
    console.error('org audience load failed:', audienceResult.status, audienceResult.message);
  }

  const audience = audienceResult.ok ? audienceResult.body.data : [];
  const pagination = audienceResult.ok ? audienceResult.body.pagination : null;
  const courses = coursesResult.ok ? coursesResult.body.data : [];

  return {
    audience,
    pagination,
    query,
    courses
  };
};
