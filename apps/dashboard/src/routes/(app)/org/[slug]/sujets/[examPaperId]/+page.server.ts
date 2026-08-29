import type { GetExamPaperSuccess } from '$features/exam-paper/utils/types';
import { classroomio, getApiHeaders } from '$lib/utils/services/api';
import { safeServerApi } from '$lib/utils/services/api/server';
import { error, redirect } from '@sveltejs/kit';

export const load = async ({ parent, cookies, params }) => {
  const { orgId } = await parent();

  if (!orgId) {
    throw redirect(302, `/org/${params.slug}`);
  }

  const result = await safeServerApi<GetExamPaperSuccess>(() =>
    classroomio['exam-paper'][':examPaperId'].$get(
      { param: { examPaperId: params.examPaperId } },
      getApiHeaders(cookies, orgId)
    )
  );

  if (!result.ok) {
    // A student who guesses the URL is sent back to the org home; a paper that
    // does not exist in this org is a 404, not a silent empty editor.
    if (result.status === 401 || result.status === 403) {
      throw redirect(302, `/org/${params.slug}`);
    }

    throw error(404, 'Exam paper not found');
  }

  const paper = result.body.data;

  return {
    paper,
    orgSlug: params.slug,
    // The breadcrumb resolver reads this for the dynamic segment.
    breadcrumb: paper.title
  };
};
