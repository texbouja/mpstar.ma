import type { MetaTagsProps } from 'svelte-meta-tags';
import { redirect } from '@sveltejs/kit';

import { t } from '$lib/utils/functions/translations';

/**
 * Public, and deliberately so: Google's OAuth verification fetches this page
 * itself, and a visitor has to be able to read it before deciding to sign up.
 */
export const load = async ({ parent, url }) => {
  const { isOrgSite, org } = await parent();

  if (!isOrgSite || !org) {
    throw redirect(307, '/');
  }

  const pageTitle = `${t.get('legal.privacy.title')} - ${org.name}`;
  const pageDescription = t.get('legal.privacy.lead');
  const canonicalUrl = new URL(url.pathname, url.origin).toString();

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

  return { org, pageMetaTags };
};
