import type { MetaTagsProps } from 'svelte-meta-tags';
import { classroomio, getApiHeaders, type InferResponseType } from '$lib/utils/services/api';
import { safeServerApi } from '$lib/utils/services/api/server';
import { redirect } from '@sveltejs/kit';

type GetPublicExamPapersRequest = (typeof classroomio)['org-site']['sujets']['$get'];
type GetPublicExamPapersSuccess = Extract<InferResponseType<GetPublicExamPapersRequest>, { success: true }>;

const EMPTY_RESULT = {
  items: [],
  facets: { matiere: [], filiere: [], concours: [], annee: [] },
  pagination: { page: 1, limit: 24, total: 0, totalPages: 0 }
};

function readPage(raw: string | null): number {
  const requested = Number(raw);

  return Number.isInteger(requested) && requested > 0 ? requested : 1;
}

export const load = async ({ parent, url, cookies }) => {
  const { isOrgSite, orgSiteName, org } = await parent();

  if (!isOrgSite || !org) {
    throw redirect(307, '/');
  }

  const siteName = orgSiteName || org.siteName;
  if (!siteName) {
    throw redirect(307, '/');
  }

  const activeSearch = url.searchParams.get('q')?.trim() ?? '';
  const activeMatiere = url.searchParams.get('matiere') ?? '';
  const activeFiliere = url.searchParams.get('filiere') ?? '';
  const activeAnnee = url.searchParams.get('annee') ?? '';
  const currentPage = readPage(url.searchParams.get('page'));

  // The visitor's cookie travels with the request so a resource marked
  // `authenticated` can be resolved for a signed-in reader; anonymous is the
  // normal case and is not an error.
  const result = await safeServerApi<GetPublicExamPapersSuccess>(() =>
    classroomio['org-site'].sujets.$get(
      {
        query: {
          siteName,
          page: String(currentPage),
          ...(activeSearch ? { q: activeSearch } : {}),
          ...(activeMatiere ? { matiere: activeMatiere } : {}),
          ...(activeFiliere ? { filiere: activeFiliere } : {}),
          ...(activeAnnee ? { annee: activeAnnee } : {})
        }
      },
      getApiHeaders(cookies)
    )
  );

  const data = result.ok ? result.body.data : EMPTY_RESULT;
  const canonicalUrl = new URL(url.pathname, url.origin).href;
  const pageTitle = `${org.name} – Sujets de concours`;
  const pageDescription = `Énoncés et corrigés de concours publiés par ${org.name}`;

  const pageMetaTags = Object.freeze({
    title: pageTitle,
    description: pageDescription,
    canonical: canonicalUrl,
    openGraph: {
      type: 'website',
      url: canonicalUrl,
      title: pageTitle,
      description: pageDescription
    }
  } satisfies MetaTagsProps);

  return {
    org,
    papers: data.items,
    facets: data.facets,
    pagination: data.pagination,
    activeSearch,
    activeMatiere,
    activeFiliere,
    activeAnnee,
    pageMetaTags
  };
};
