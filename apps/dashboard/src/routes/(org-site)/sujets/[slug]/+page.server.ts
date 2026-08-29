import type { MetaTagsProps } from 'svelte-meta-tags';
import { classroomio, getApiHeaders, type InferResponseType } from '$lib/utils/services/api';
import { safeServerApi } from '$lib/utils/services/api/server';
import { error, redirect } from '@sveltejs/kit';

type GetPublicExamPaperRequest = (typeof classroomio)['org-site']['sujets'][':slug']['$get'];
type GetPublicExamPaperSuccess = Extract<InferResponseType<GetPublicExamPaperRequest>, { success: true }>;

export const load = async ({ parent, params, url, cookies }) => {
  const { isOrgSite, orgSiteName, org } = await parent();

  if (!isOrgSite || !org) {
    throw redirect(307, '/');
  }

  const siteName = orgSiteName || org.siteName;
  if (!siteName) {
    throw redirect(307, '/');
  }

  // The visitor's cookie decides whether a resource marked `authenticated` is
  // returned; anonymous is the normal case, not an error.
  const result = await safeServerApi<GetPublicExamPaperSuccess>(() =>
    classroomio['org-site'].sujets[':slug'].$get(
      { param: { slug: params.slug }, query: { siteName } },
      getApiHeaders(cookies)
    )
  );

  if (!result.ok) {
    throw error(404, 'Exam paper not found');
  }

  const paper = result.body.data;
  const canonicalUrl = new URL(url.pathname, url.origin).href;
  const description = paper.description ?? `${paper.concours} ${paper.annee} · ${paper.filiere} · ${paper.epreuve}`;

  const pageMetaTags = Object.freeze({
    title: `${paper.title} – ${org.name}`,
    description,
    canonical: canonicalUrl,
    openGraph: {
      type: 'article',
      url: canonicalUrl,
      title: paper.title,
      description
    }
  } satisfies MetaTagsProps);

  return { org, paper, pageMetaTags };
};
