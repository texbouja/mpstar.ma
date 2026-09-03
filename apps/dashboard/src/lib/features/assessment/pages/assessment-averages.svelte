<script lang="ts">
  import { Badge } from '@cio/ui/base/badge';
  import { Button } from '@cio/ui/base/button';
  import * as Page from '@cio/ui/base/page';
  import * as Select from '@cio/ui/base/select';
  import * as Table from '@cio/ui/base/table';
  import { Empty } from '@cio/ui/custom/empty';
  import CalculatorIcon from '@lucide/svelte/icons/calculator';
  import { untrack } from 'svelte';

  import { bulletinApi } from '$features/assessment/api';
  import type { AcademicTermItem, Bulletin, CoefficientGridItem, SubjectItem } from '$features/assessment/utils/types';
  import type { TargetableCohort } from '$features/assessment/utils/cohort-target-utils';
  import { onlyClasses } from '$features/assessment/utils/cohort-target-utils';
  import { formatMark } from '$features/assessment/utils/assessment-utils';
  import { t } from '$lib/utils/functions/translations';

  interface Props {
    initialBulletin: Bulletin;
    terms: AcademicTermItem[];
    currentTermId: string | null;
    cohorts: TargetableCohort[];
    grids: CoefficientGridItem[];
    subjects: SubjectItem[];
    orgSlug: string;
  }

  let { initialBulletin, terms, currentTermId, cohorts, grids, orgSlug }: Props = $props();

  const ALL = 'all';
  const NO_GRID = 'none';

  const classes = $derived(onlyClasses(cohorts));

  /**
   * The page opens on the current term, and on the last closed one when today
   * falls in no period — never on "everything", which invariant 12 forbids.
   */
  const openingTermId = currentTermId ?? terms.at(-1)?.id ?? '';

  let termId = $state(openingTermId);
  let cohortId = $state(ALL);
  let gridId = $state(NO_GRID);

  untrack(() => {
    bulletinApi.bulletin = initialBulletin;
  });

  const bulletin = $derived(bulletinApi.bulletin);
  const selectedTerm = $derived(terms.find((term) => term.id === termId) ?? null);

  const termOptions = $derived(terms.map((term) => ({ value: term.id, label: term.name })));
  const cohortOptions = $derived([
    { value: ALL, label: $t('scolarite.averages.all_classes') },
    ...classes.map((cohort) => ({ value: cohort.id, label: cohort.name }))
  ]);
  const gridOptions = $derived([
    { value: NO_GRID, label: $t('scolarite.averages.no_grid') },
    ...grids.map((grid) => ({ value: grid.id, label: grid.name }))
  ]);

  /** Reload on an explicit choice, not from an effect watching the three values. */
  async function reload() {
    await bulletinApi.load({
      termId: termId || undefined,
      cohortId: cohortId === ALL ? undefined : cohortId,
      gridId: gridId === NO_GRID ? undefined : gridId
    });
  }

  function handleTermChange(value: string) {
    termId = value;
    reload();
  }

  function handleCohortChange(value: string) {
    cohortId = value;
    reload();
  }

  function handleGridChange(value: string) {
    gridId = value;
    reload();
  }

  function studentName(profileId: string): string {
    return bulletin.students.find((student) => student.profileId === profileId)?.studentName ?? '';
  }

  const hasAnything = $derived(bulletin.perAssessment.length > 0);
</script>

<Page.Root class="w-full">
  <Page.Header>
    <Page.HeaderContent>
      <Page.Title>{$t('scolarite.averages.heading')}</Page.Title>
      <Page.Subtitle>{$t('scolarite.averages.subtitle')}</Page.Subtitle>
    </Page.HeaderContent>
    <Page.Action>
      <Button variant="secondary" href="/org/{orgSlug}/scolarite">{$t('scolarite.actions.back_to_list')}</Button>
    </Page.Action>
  </Page.Header>

  <Page.Body>
    {#snippet child()}
      <div class="space-y-6">
        <div class="flex flex-wrap items-end gap-3">
          <div class="space-y-1.5">
            <p class="text-sm font-medium">{$t('scolarite.averages.term')}</p>
            <Select.Root type="single" value={termId} onValueChange={handleTermChange}>
              <Select.Trigger class="w-56">
                {termOptions.find((option) => option.value === termId)?.label ?? $t('scolarite.averages.no_term')}
              </Select.Trigger>
              <Select.Content>
                {#each termOptions as option (option.value)}
                  <Select.Item value={option.value}>{option.label}</Select.Item>
                {/each}
              </Select.Content>
            </Select.Root>
          </div>

          <div class="space-y-1.5">
            <p class="text-sm font-medium">{$t('scolarite.averages.class')}</p>
            <Select.Root type="single" value={cohortId} onValueChange={handleCohortChange}>
              <Select.Trigger class="w-56">
                {cohortOptions.find((option) => option.value === cohortId)?.label}
              </Select.Trigger>
              <Select.Content>
                {#each cohortOptions as option (option.value)}
                  <Select.Item value={option.value}>{option.label}</Select.Item>
                {/each}
              </Select.Content>
            </Select.Root>
          </div>

          <div class="space-y-1.5">
            <p class="text-sm font-medium">{$t('scolarite.averages.grid')}</p>
            <Select.Root type="single" value={gridId} onValueChange={handleGridChange}>
              <Select.Trigger class="w-56">
                {gridOptions.find((option) => option.value === gridId)?.label}
              </Select.Trigger>
              <Select.Content>
                {#each gridOptions as option (option.value)}
                  <Select.Item value={option.value}>{option.label}</Select.Item>
                {/each}
              </Select.Content>
            </Select.Root>
          </div>
        </div>

        {#if terms.length === 0}
          <!-- Invariant 12: a bulletin reading is bounded by a period. Without one
               the page says so instead of quietly averaging the whole year. -->
          <p class="ui:text-muted-foreground text-sm">{$t('scolarite.averages.no_term_warning')}</p>
        {:else if selectedTerm}
          <p class="ui:text-muted-foreground text-sm">
            {$t('scolarite.averages.term_bounds', { from: selectedTerm.startsOn, to: selectedTerm.endsOn })}
          </p>
        {/if}

        {#if !hasAnything}
          <Empty
            title={$t('scolarite.averages.empty.title')}
            description={$t('scolarite.averages.empty.description')}
            icon={CalculatorIcon}
            variant="page"
          />
        {:else}
          <!-- The subject reading: the bulletin's own, and the one that counts. -->
          <section class="space-y-3">
            <h2 class="text-sm font-semibold">{$t('scolarite.averages.by_subject')}</h2>
            {#each bulletin.perSubject as reading (reading.subjectId ?? 'none')}
              <div class="rounded-md border">
                <div class="flex items-center justify-between border-b px-4 py-2">
                  <p class="font-medium">
                    {reading.subjectName ?? $t('scolarite.table.no_subject')}
                  </p>
                  <p class="ui:text-muted-foreground text-sm">
                    {$t('scolarite.averages.class_average', { value: formatMark(reading.classAverage) })}
                  </p>
                </div>
                <Table.Root>
                  <Table.Header>
                    <Table.Row>
                      <Table.Head>{$t('scolarite.averages.student')}</Table.Head>
                      <Table.Head class="text-right">{$t('scolarite.averages.average')}</Table.Head>
                      <Table.Head class="text-right">{$t('scolarite.averages.rank')}</Table.Head>
                    </Table.Row>
                  </Table.Header>
                  <Table.Body>
                    {#each reading.rows as row (row.profileId)}
                      <Table.Row>
                        <Table.Cell class="font-medium">{studentName(row.profileId)}</Table.Cell>
                        <Table.Cell class="text-right tabular-nums">{formatMark(row.average)}</Table.Cell>
                        <Table.Cell class="ui:text-muted-foreground text-right tabular-nums">
                          {row.rank ?? '—'}
                        </Table.Cell>
                      </Table.Row>
                    {/each}
                  </Table.Body>
                </Table.Root>
              </div>
            {/each}
          </section>

          <!-- The per-paper reading: three columns, always together. -->
          <section class="space-y-3">
            <h2 class="text-sm font-semibold">{$t('scolarite.averages.by_assessment')}</h2>
            {#each bulletin.perAssessment as reading (reading.assessmentId)}
              <div class="rounded-md border">
                <div class="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2">
                  <p class="font-medium">{reading.title}</p>
                  <div class="flex items-center gap-2">
                    <Badge variant="secondary">
                      {$t('scolarite.averages.out_of', { total: reading.pointsTotal })}
                    </Badge>
                    {#if reading.isHarmonized}
                      <Badge variant="secondary">{$t('scolarite.averages.harmonized')}</Badge>
                    {/if}
                  </div>
                </div>
                <Table.Root>
                  <Table.Header>
                    <Table.Row>
                      <Table.Head>{$t('scolarite.averages.student')}</Table.Head>
                      <Table.Head class="text-right">{$t('scolarite.averages.raw')}</Table.Head>
                      <Table.Head class="text-right">{$t('scolarite.averages.harmonized_mark')}</Table.Head>
                      <Table.Head class="text-right">{$t('scolarite.averages.rank')}</Table.Head>
                    </Table.Row>
                  </Table.Header>
                  <Table.Body>
                    {#each reading.rows as row (row.profileId)}
                      <Table.Row>
                        <Table.Cell class="font-medium">{studentName(row.profileId)}</Table.Cell>
                        <Table.Cell class="ui:text-muted-foreground text-right tabular-nums">
                          {row.raw === null ? '—' : `${formatMark(row.raw)} / ${reading.pointsTotal}`}
                        </Table.Cell>
                        <Table.Cell class="text-right tabular-nums">{formatMark(row.harmonized)}</Table.Cell>
                        <Table.Cell class="ui:text-muted-foreground text-right tabular-nums">
                          {row.rank ?? '—'}
                        </Table.Cell>
                      </Table.Row>
                    {/each}
                  </Table.Body>
                </Table.Root>
              </div>
            {/each}
          </section>

          <!-- The general reading exists only once a grid is named. -->
          <section class="space-y-3">
            <h2 class="text-sm font-semibold">{$t('scolarite.averages.general')}</h2>
            {#if !bulletin.general}
              <p class="ui:text-muted-foreground text-sm">{$t('scolarite.averages.general_no_grid')}</p>
            {:else}
              <div class="rounded-md border">
                <div class="flex items-center justify-between border-b px-4 py-2">
                  <p class="font-medium">{bulletin.general.gridName}</p>
                  <p class="ui:text-muted-foreground text-sm">
                    {$t('scolarite.averages.class_average', { value: formatMark(bulletin.general.classAverage) })}
                  </p>
                </div>
                <Table.Root>
                  <Table.Header>
                    <Table.Row>
                      <Table.Head>{$t('scolarite.averages.student')}</Table.Head>
                      <Table.Head class="text-right">{$t('scolarite.averages.average')}</Table.Head>
                      <Table.Head class="text-right">{$t('scolarite.averages.rank')}</Table.Head>
                    </Table.Row>
                  </Table.Header>
                  <Table.Body>
                    {#each bulletin.general.rows as row (row.profileId)}
                      <Table.Row>
                        <Table.Cell class="font-medium">{studentName(row.profileId)}</Table.Cell>
                        <Table.Cell class="text-right tabular-nums">{formatMark(row.average)}</Table.Cell>
                        <Table.Cell class="ui:text-muted-foreground text-right tabular-nums">
                          {row.rank ?? '—'}
                        </Table.Cell>
                      </Table.Row>
                    {/each}
                  </Table.Body>
                </Table.Root>
              </div>
            {/if}
          </section>
        {/if}
      </div>
    {/snippet}
  </Page.Body>
</Page.Root>
