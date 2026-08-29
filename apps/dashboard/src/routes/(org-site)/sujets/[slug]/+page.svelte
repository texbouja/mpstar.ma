<script lang="ts">
  import { resolve } from '$app/paths';

  import { Badge } from '@cio/ui/base/badge';
  import { Button } from '@cio/ui/base/button';
  import { LandingThemeScope, OrgLandingPageFooter } from '@cio/ui/custom/org-landing-page';

  import { matiereLabelKey } from '$features/exam-paper/utils/exam-paper-utils';
  import { normalizeLandingPageSettings } from '$features/org/utils/landing-page';
  import { PoweredBy } from '$features/ui';
  import { t } from '$lib/utils/functions/translations';
  import { basePath } from '$lib/utils/store/app';
  import { user } from '$lib/utils/store/user';
  import { EXAM_PAPER_RESOURCE_KINDS } from '@cio/utils/validation/exam-paper';

  let { data } = $props();

  const paper = $derived(data.paper);
  const landingSettings = $derived(normalizeLandingPageSettings(data.org.landingpage));
  const NavComponent = $derived(data.theme.Nav);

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

  const sections = $derived(
    EXAM_PAPER_RESOURCE_KINDS.map((kind) => ({
      kind,
      resource: paper.resources.find((entry) => entry.kind === kind)
    }))
  );
</script>

<PoweredBy />

<LandingThemeScope theme={landingSettings.theme} class="ui:font-sans">
  <main>
    <NavComponent
      orgName={data.org.name}
      logoUrl={data.org.avatarUrl ?? undefined}
      navItems={landingSettings.navItems}
      {authAction}
    />

    <article class="mx-auto w-full max-w-4xl px-4 py-8 md:px-6">
      <a class="ui:text-muted-foreground text-sm hover:underline" href="/sujets">
        ← {$t('exam_papers.public.back_to_list')}
      </a>

      <header class="mt-4 space-y-3">
        <h1 class="text-3xl font-semibold">{paper.title}</h1>
        <div class="flex flex-wrap gap-2">
          <Badge>{$t(matiereLabelKey(paper.matiere))}</Badge>
          <Badge variant="secondary">{paper.filiere}</Badge>
          <Badge variant="secondary">{paper.concours}</Badge>
          <Badge variant="secondary">{paper.annee}</Badge>
          <Badge variant="secondary">{paper.epreuve}</Badge>
        </div>
        {#if paper.description}
          <p class="ui:text-muted-foreground">{paper.description}</p>
        {/if}
      </header>

      {#each sections as section (section.kind)}
        <section class="mt-10">
          <h2 class="mb-3 text-2xl font-semibold">{$t(`exam_papers.resource_kinds.${section.kind}`)}</h2>

          {#if !section.resource}
            <p class="ui:text-muted-foreground italic">
              {section.kind === 'corrige' ? $t('exam_papers.public.corrige_soon') : '—'}
            </p>
          {:else if section.resource.format === 'pdf'}
            {#if section.resource.fileUrl}
              <Button href={section.resource.fileUrl} target="_blank" rel="noopener">
                {$t('exam_papers.public.open_pdf')}
              </Button>
            {:else}
              <p class="ui:text-muted-foreground italic">{$t('exam_papers.public.pdf_unavailable')}</p>
            {/if}
          {:else}
            <!-- Sanitized at the write site by the ingest service (see
                 services/exam-paper.ts), and already typeset: every formula is an
                 inline SVG, so this page loads no math library. -->
            <div class="prose academic-content max-w-none rounded-lg border p-6">
              {@html section.resource.contentHtml}
            </div>
          {/if}
        </section>
      {/each}
    </article>

    <OrgLandingPageFooter
      orgName={data.org.name}
      logoUrl={data.org.avatarUrl ?? undefined}
      footer={landingSettings.footer}
      variant={landingSettings.theme}
    />
  </main>
</LandingThemeScope>
