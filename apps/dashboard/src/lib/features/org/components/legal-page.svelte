<script lang="ts">
  import type { Component } from 'svelte';
  import { resolve } from '$app/paths';

  import { LandingThemeScope, OrgLandingPageFooter } from '@cio/ui/custom/org-landing-page';

  import type { AccountOrg } from '$features/app/types';
  import type { LegalDocument } from '$features/org/utils/legal';
  import LegalDocumentBody from './legal-document.svelte';
  import { PoweredBy } from '$features/ui';
  import { normalizeLandingPageSettings } from '$features/org/utils/landing-page';
  import { basePath } from '$lib/utils/store/app';
  import { t } from '$lib/utils/functions/translations';
  import { user } from '$lib/utils/store/user';

  interface Props {
    org: AccountOrg;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    nav: Component<any>;
    document: LegalDocument;
  }

  let { org, nav, document }: Props = $props();

  const landingSettings = $derived(normalizeLandingPageSettings(org.landingpage));
  const NavComponent = $derived(nav);

  const authAction = $derived(
    $user.isLoggedIn
      ? {
          label: t.get($basePath === '/lms' || $basePath === '#' ? 'navigation.goto_lms' : 'navigation.goto_dashboard'),
          href: resolve($basePath !== '#' ? $basePath : '/lms', {})
        }
      : {
          label: t.get('navigation.login'),
          href: '/login'
        }
  );
</script>

<PoweredBy />

<LandingThemeScope theme={landingSettings.theme} class="ui:font-sans">
  <main>
    <NavComponent
      orgName={org.name}
      logoUrl={org.avatarUrl ?? undefined}
      navItems={landingSettings.navItems}
      {authAction}
    />

    <LegalDocumentBody {document} />

    <OrgLandingPageFooter
      orgName={org.name}
      logoUrl={org.avatarUrl ?? undefined}
      footer={landingSettings.footer}
      variant={landingSettings.theme}
    />
  </main>
</LandingThemeScope>
