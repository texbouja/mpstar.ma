<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import { SvelteURLSearchParams } from 'svelte/reactivity';

  import { Input } from '@cio/ui/base/input';
  import * as Pagination from '@cio/ui/base/pagination';
  import * as Select from '@cio/ui/base/select';
  import { Empty } from '@cio/ui/custom/empty';
  import { LandingThemeScope, OrgLandingPageFooter } from '@cio/ui/custom/org-landing-page';

  import FileTextIcon from '@lucide/svelte/icons/file-text';

  import { PoweredBy } from '$features/ui';
  import { matiereLabelKey, taxonomySummary } from '$features/exam-paper/utils/exam-paper-utils';
  import { normalizeLandingPageSettings } from '$features/org/utils/landing-page';
  import { t } from '$lib/utils/functions/translations';
  import { basePath } from '$lib/utils/store/app';
  import { user } from '$lib/utils/store/user';
  import { EXAM_PAPER_FILIERES, EXAM_PAPER_MATIERES } from '@cio/utils/validation/exam-paper';

  let { data } = $props();

  const ALL = 'all';

  let searchInput = $state(data.activeSearch);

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

  const matiereValue = $derived(data.activeMatiere || ALL);
  const filiereValue = $derived(data.activeFiliere || ALL);
  const anneeValue = $derived(data.activeAnnee || ALL);
  const isFiltered = $derived(
    Boolean(data.activeSearch || data.activeMatiere || data.activeFiliere || data.activeAnnee)
  );

  /**
   * Filters live in the URL rather than in component state: a filtered catalogue
   * is something a teacher sends to a class as a link, and the server load has to
   * be able to answer it on a cold request.
   */
  async function applyFilters(next: Record<string, string | undefined>) {
    const params = new SvelteURLSearchParams(page.url.searchParams);

    for (const [key, value] of Object.entries(next)) {
      if (!value || value === ALL) {
        params.delete(key);
      } else {
        params.set(key, value);
      }
    }

    // Any filter change invalidates the page number: page 3 of a narrower result
    // is usually empty.
    params.delete('page');

    const query = params.toString();
    await goto(resolve(`/sujets${query ? `?${query}` : ''}`, {}), { keepFocus: true, noScroll: true });
  }

  async function goToPage(nextPage: number) {
    if (nextPage === data.pagination.page) return;

    const params = new SvelteURLSearchParams(page.url.searchParams);

    if (nextPage > 1) {
      params.set('page', String(nextPage));
    } else {
      params.delete('page');
    }

    const query = params.toString();
    await goto(resolve(`/sujets${query ? `?${query}` : ''}`, {}));
  }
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

    <section class="mx-auto w-full max-w-5xl px-4 py-8 md:px-6">
      <header class="mb-6 space-y-2">
        <h1 class="text-3xl font-semibold">{$t('exam_papers.public.heading')}</h1>
        <p class="ui:text-muted-foreground">{$t('exam_papers.public.subtitle')}</p>
      </header>

      <div class="mb-6 flex flex-wrap items-center gap-2">
        <Input
          class="max-w-xs"
          placeholder={$t('exam_papers.filters.search')}
          bind:value={searchInput}
          onchange={() => applyFilters({ q: searchInput })}
        />

        <Select.Root type="single" value={matiereValue} onValueChange={(value) => applyFilters({ matiere: value })}>
          <Select.Trigger class="w-44">
            {matiereValue === ALL ? $t('exam_papers.filters.all_matieres') : $t(matiereLabelKey(matiereValue))}
          </Select.Trigger>
          <Select.Content>
            <Select.Item value={ALL}>{$t('exam_papers.filters.all_matieres')}</Select.Item>
            {#each EXAM_PAPER_MATIERES as matiere (matiere)}
              <Select.Item value={matiere}>{$t(matiereLabelKey(matiere))}</Select.Item>
            {/each}
          </Select.Content>
        </Select.Root>

        <Select.Root type="single" value={filiereValue} onValueChange={(value) => applyFilters({ filiere: value })}>
          <Select.Trigger class="w-36">
            {filiereValue === ALL ? $t('exam_papers.filters.all_filieres') : filiereValue}
          </Select.Trigger>
          <Select.Content>
            <Select.Item value={ALL}>{$t('exam_papers.filters.all_filieres')}</Select.Item>
            {#each EXAM_PAPER_FILIERES as filiere (filiere)}
              <Select.Item value={filiere}>{filiere}</Select.Item>
            {/each}
          </Select.Content>
        </Select.Root>

        <Select.Root type="single" value={anneeValue} onValueChange={(value) => applyFilters({ annee: value })}>
          <Select.Trigger class="w-32">
            {anneeValue === ALL ? $t('exam_papers.filters.all_annees') : anneeValue}
          </Select.Trigger>
          <Select.Content>
            <Select.Item value={ALL}>{$t('exam_papers.filters.all_annees')}</Select.Item>
            {#each data.facets.annee as facet (facet.value)}
              <Select.Item value={String(facet.value)}>{facet.value} ({facet.count})</Select.Item>
            {/each}
          </Select.Content>
        </Select.Root>
      </div>

      {#if data.papers.length === 0}
        <Empty
          title={isFiltered ? $t('exam_papers.public.empty_filtered') : $t('exam_papers.public.empty')}
          description={isFiltered ? $t('exam_papers.public.empty_filtered_hint') : $t('exam_papers.public.empty_hint')}
          icon={FileTextIcon}
          variant="page"
        />
      {:else}
        <ul class="space-y-3">
          {#each data.papers as paper (paper.id)}
            <li class="rounded-lg border p-4 transition-colors hover:bg-black/[0.02]">
              <a class="block space-y-1" href="/sujets/{paper.slug}">
                <span class="block font-medium">{paper.title}</span>
                <span class="ui:text-muted-foreground block text-sm">
                  {$t(matiereLabelKey(paper.matiere))} · {taxonomySummary(paper)}
                </span>
              </a>
            </li>
          {/each}
        </ul>

        {#if data.pagination.totalPages > 1}
          <Pagination.Root
            count={data.pagination.total}
            perPage={data.pagination.limit}
            page={data.pagination.page}
            onPageChange={goToPage}
            class="mt-8"
          >
            {#snippet children({ pages, currentPage })}
              <Pagination.Content>
                <Pagination.Item>
                  <Pagination.PrevButton />
                </Pagination.Item>
                {#each pages as pageItem (pageItem.key)}
                  {#if pageItem.type === 'ellipsis'}
                    <Pagination.Item>
                      <Pagination.Ellipsis />
                    </Pagination.Item>
                  {:else}
                    <Pagination.Item>
                      <Pagination.Link page={pageItem} isActive={currentPage === pageItem.value}>
                        {pageItem.value}
                      </Pagination.Link>
                    </Pagination.Item>
                  {/if}
                {/each}
                <Pagination.Item>
                  <Pagination.NextButton />
                </Pagination.Item>
              </Pagination.Content>
            {/snippet}
          </Pagination.Root>
        {/if}
      {/if}
    </section>

    <OrgLandingPageFooter
      orgName={data.org.name}
      logoUrl={data.org.avatarUrl ?? undefined}
      footer={landingSettings.footer}
      variant={landingSettings.theme}
    />
  </main>
</LandingThemeScope>
