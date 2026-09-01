<script lang="ts">
  import { Button } from '@cio/ui/base/button';
  import * as Page from '@cio/ui/base/page';
  import * as Table from '@cio/ui/base/table';
  import { Empty } from '@cio/ui/custom/empty';

  import ArrowLeftIcon from '@lucide/svelte/icons/arrow-left';
  import ChartNoAxesColumnIcon from '@lucide/svelte/icons/chart-no-axes-column';
  import { untrack } from 'svelte';

  import { assessmentApi } from '$features/assessment/api';
  import type { AssessmentLedger } from '$features/assessment/utils/types';
  import { formatMark, studentAverages } from '$features/assessment/utils/assessment-utils';
  import { t } from '$lib/utils/functions/translations';

  interface Props {
    initialLedger: AssessmentLedger;
    orgSlug: string;
  }

  let { initialLedger, orgSlug }: Props = $props();

  untrack(() => {
    assessmentApi.ledger = initialLedger;
  });

  const ledger = $derived(assessmentApi.ledger);
  const rows = $derived(studentAverages(ledger));

  // (profileId, assessmentId) -> mark, for the per-assessment columns.
  const markLookup = $derived(
    new Map(ledger.results.map((result) => [`${result.profileId}:${result.assessmentId}`, result.value]))
  );
</script>

<Page.Root class="w-full">
  <Page.Header>
    <Page.HeaderContent>
      <Page.Title>{$t('scolarite.averages.heading')}</Page.Title>
      <Page.Subtitle>{$t('scolarite.averages.subtitle')}</Page.Subtitle>
    </Page.HeaderContent>
    <Page.Action>
      <Button variant="secondary" href="/org/{orgSlug}/scolarite">
        <ArrowLeftIcon size={16} />
        {$t('scolarite.actions.back_to_list')}
      </Button>
    </Page.Action>
  </Page.Header>

  <Page.Body>
    {#snippet child()}
      {#if rows.length === 0}
        <Empty
          title={$t('scolarite.averages.empty_title')}
          description={$t('scolarite.averages.empty_description')}
          icon={ChartNoAxesColumnIcon}
          variant="page"
        />
      {:else}
        <div class="max-h-[70vh] overflow-auto rounded-md border">
          <Table.Root>
            <Table.Header class="ui:bg-background sticky top-0">
              <Table.Row>
                <Table.Head class="ui:bg-background sticky left-0">{$t('scolarite.report.student')}</Table.Head>
                {#each ledger.assessments as assessment (assessment.id)}
                  <Table.Head class="text-right whitespace-nowrap">
                    {assessment.title}
                    <span class="ui:text-muted-foreground block text-xs font-normal">
                      {$t('scolarite.table.coefficient')}
                      {assessment.coefficient}
                    </span>
                  </Table.Head>
                {/each}
                <Table.Head class="ui:bg-background sticky right-0 text-right">
                  {$t('scolarite.averages.weighted_mean')}
                </Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {#each rows as row (row.profileId)}
                <Table.Row>
                  <Table.Cell class="ui:bg-background sticky left-0 font-medium">{row.studentName}</Table.Cell>
                  {#each ledger.assessments as assessment (assessment.id)}
                    <Table.Cell class="text-right tabular-nums">
                      {formatMark(markLookup.get(`${row.profileId}:${assessment.id}`))}
                    </Table.Cell>
                  {/each}
                  <Table.Cell class="ui:bg-background sticky right-0 text-right font-semibold tabular-nums">
                    {formatMark(row.weightedAverage)}
                  </Table.Cell>
                </Table.Row>
              {/each}
            </Table.Body>
          </Table.Root>
        </div>
      {/if}
    {/snippet}
  </Page.Body>
</Page.Root>
