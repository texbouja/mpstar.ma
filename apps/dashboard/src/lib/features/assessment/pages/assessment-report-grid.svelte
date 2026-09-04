<script lang="ts">
  import { Button } from '@cio/ui/base/button';
  import * as Dialog from '@cio/ui/base/dialog';
  import { Input } from '@cio/ui/base/input';
  import * as Select from '@cio/ui/base/select';
  import * as Table from '@cio/ui/base/table';
  import { Empty } from '@cio/ui/custom/empty';

  import UsersRoundIcon from '@lucide/svelte/icons/users-round';
  import { untrack } from 'svelte';

  import { assessmentApi } from '$features/assessment/api';
  import type { AssessmentResultItem, ReportGridRow } from '$features/assessment/utils/types';
  import {
    dirtyReportRows,
    rosterUnavailableLabelKey,
    rowsInCohort,
    toReportGridRows,
    toReportPayload
  } from '$features/assessment/utils/assessment-utils';
  import { t } from '$lib/utils/functions/translations';
  import { snackbar } from '$features/ui/snackbar/store';
  import type { OrganizationAudienceMember } from '$features/org/utils/types';

  interface Props {
    assessmentId: string;
    initialResults: AssessmentResultItem[];
    /** The paper's real total. Marks are entered on this scale, not on 20. */
    pointsTotal: number;
    /**
     * The students of the classes this paper targets, each carrying the targeted
     * classes he sits in. The grid opens on their union rather than on the whole
     * organization; adding someone from outside stays possible through the
     * roster picker.
     */
    cohortStudents: { profileId: string; studentName: string; cohortIds: string[] }[];
    /** The classes this paper targets — what the entry filter offers. */
    cohorts: { cohortId: string; name: string }[];
    /**
     * Whether this reader may write a mark — `assessment:result:write`, held by
     * ADMIN and STAFF only since 4 September 2026. A teacher reads his classes
     * here and asks for a rectification in the thread below the grid.
     */
    canReport: boolean;
    hasUnsavedChanges?: boolean;
  }

  let {
    assessmentId,
    initialResults,
    pointsTotal,
    cohortStudents,
    cohorts,
    canReport,
    hasUnsavedChanges = $bindable(false)
  }: Props = $props();

  /** No class picked. A grid of one class needs no filter, and shows none. */
  const ALL_CLASSES = '';
  let cohortFilter = $state(ALL_CLASSES);

  const cohortIdsByProfile = $derived(new Map(cohortStudents.map((student) => [student.profileId, student.cohortIds])));
  const filterLabel = $derived(cohorts.find((cohort) => cohort.cohortId === cohortFilter)?.name ?? '');

  let rows = $state<ReportGridRow[]>([]);
  /** What the grid held when it was last loaded or saved — a separate copy, never the same objects as `rows`. */
  let savedRows = $state<ReportGridRow[]>([]);

  let isRosterOpen = $state(false);
  let rosterSearch = $state('');
  let rosterResults = $state<OrganizationAudienceMember[]>([]);
  let isRosterLoading = $state(false);

  /**
   * Seeds the grid with the reported marks, then adds a blank line for every
   * student of the targeted classes who has none yet.
   *
   * This is the correction of a stopgap, not a new feature: before
   * `assessment_cohort`, the grid could only open on whoever already had a mark,
   * and a class had to be typed in one student at a time.
   */
  function seed(results: AssessmentResultItem[]) {
    const reported = toReportGridRows(results);
    const reportedIds = new Set(reported.map((row) => row.profileId));
    const missing = cohortStudents
      .filter((student) => !reportedIds.has(student.profileId))
      .map((student) => ({
        profileId: student.profileId,
        studentName: student.studentName,
        valueText: '',
        comment: ''
      }));

    const all = [...reported, ...missing].sort((first, second) =>
      first.studentName.localeCompare(second.studentName, 'fr')
    );

    rows = all;
    savedRows = all.map((row) => ({ ...row }));
  }

  untrack(() => {
    assessmentApi.results = initialResults;
    seed(initialResults);
  });

  const dirtyRows = $derived(dirtyReportRows(rows, savedRows));

  /**
   * What the grid shows. A filter hides lines, it never drops them: the marks
   * typed under one class are still saved after switching to another, and the
   * paper's harmonisation — which is computed over the whole class set — is
   * untouched by what the marker happens to be looking at.
   */
  const visibleRows = $derived(rowsInCohort(rows, cohortIdsByProfile, cohortFilter || null));

  $effect(() => {
    hasUnsavedChanges = dirtyRows.length > 0;
  });

  const knownProfileIds = $derived(new Set(rows.map((row) => row.profileId)));

  async function openRoster() {
    isRosterOpen = true;
    await runRosterSearch();
  }

  async function runRosterSearch() {
    isRosterLoading = true;
    rosterResults = await assessmentApi.roster(rosterSearch);
    isRosterLoading = false;
  }

  function addStudent(member: OrganizationAudienceMember) {
    if (!member.profileId || knownProfileIds.has(member.profileId)) return;

    rows = [...rows, { profileId: member.profileId, studentName: member.name, valueText: '', comment: '' }];
  }

  export function handleDiscard() {
    seed(assessmentApi.results);
  }

  export async function handleSave() {
    // Only what the tutor actually touched: replaying an untouched line would
    // hand someone else's mark to whoever pressed Save.
    const { results, invalidRows } = toReportPayload(dirtyRows, pointsTotal);

    if (invalidRows.length > 0) {
      snackbar.error(t.get('scolarite.report.invalid_marks', { total: pointsTotal, names: invalidRows.join(', ') }));
      return;
    }

    if (results.length === 0) {
      snackbar.error('scolarite.report.nothing_to_save');
      return;
    }

    const saved = await assessmentApi.reportResults(assessmentId, { results });

    if (saved) {
      seed(assessmentApi.results);
    }
  }
</script>

<div class="space-y-4">
  <div class="flex flex-wrap items-center justify-between gap-3">
    <!-- A DS commun carries several hundred lines; the marker holds one pile at
         a time. The filter is offered only when there is something to choose. -->
    {#if cohorts.length > 1}
      <div class="flex items-center gap-2">
        <span class="text-sm font-medium">{$t('scolarite.report.class_filter')}</span>
        <Select.Root type="single" bind:value={cohortFilter}>
          <Select.Trigger class="w-56">
            {filterLabel || $t('scolarite.report.all_classes')}
          </Select.Trigger>
          <Select.Content>
            <Select.Item value={ALL_CLASSES}>{$t('scolarite.report.all_classes')}</Select.Item>
            {#each cohorts as cohort (cohort.cohortId)}
              <Select.Item value={cohort.cohortId}>{cohort.name}</Select.Item>
            {/each}
          </Select.Content>
        </Select.Root>
        <span class="ui:text-muted-foreground text-sm">
          {$t('scolarite.report.shown_count', { shown: visibleRows.length, total: rows.length })}
        </span>
      </div>
    {:else}
      <span></span>
    {/if}

    {#if canReport}
      <Button variant="secondary" onclick={openRoster}>
        <UsersRoundIcon size={16} />
        {$t('scolarite.report.add_students')}
      </Button>
    {:else}
      <p class="ui:text-muted-foreground text-sm">{$t('scolarite.report.read_only')}</p>
    {/if}
  </div>

  {#if rows.length > 0 && visibleRows.length === 0}
    <!-- The paper has lines, this class has none: say which of the two is empty
         rather than showing the same page as an unstaffed paper. -->
    <p class="ui:text-muted-foreground text-sm">{$t('scolarite.report.empty_class')}</p>
  {:else if rows.length === 0}
    <Empty
      title={$t('scolarite.report.empty_title')}
      description={$t('scolarite.report.empty_description')}
      icon={UsersRoundIcon}
      variant="page"
    >
      {#if canReport}
        <Button onclick={openRoster}>{$t('scolarite.report.add_students')}</Button>
      {/if}
    </Empty>
  {:else}
    <div class="overflow-x-auto rounded-md border">
      <Table.Root>
        <Table.Header>
          <Table.Row>
            <Table.Head>{$t('scolarite.report.student')}</Table.Head>
            <Table.Head class="w-32">
              {$t('scolarite.report.mark_out_of', { total: pointsTotal })}
            </Table.Head>
            <Table.Head>{$t('scolarite.report.comment')}</Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {#each visibleRows as row (row.profileId)}
            <Table.Row>
              <Table.Cell class="font-medium">{row.studentName}</Table.Cell>
              <Table.Cell>
                <Input
                  type="number"
                  min="0"
                  max="20"
                  step="0.25"
                  class="tabular-nums"
                  placeholder={$t('scolarite.report.absent')}
                  disabled={!canReport}
                  bind:value={row.valueText}
                />
              </Table.Cell>
              <Table.Cell>
                <Input
                  bind:value={row.comment}
                  disabled={!canReport}
                  placeholder={$t('scolarite.report.comment_placeholder')}
                />
              </Table.Cell>
            </Table.Row>
          {/each}
        </Table.Body>
      </Table.Root>
    </div>
  {/if}
</div>

<Dialog.Root open={isRosterOpen} onOpenChange={(isOpen) => (isRosterOpen = isOpen)}>
  <Dialog.Content class="max-h-[90vh] overflow-y-auto sm:max-w-lg">
    <Dialog.Header>
      <Dialog.Title>{$t('scolarite.report.roster_title')}</Dialog.Title>
      <Dialog.Description>{$t('scolarite.report.roster_description')}</Dialog.Description>
    </Dialog.Header>

    <div class="space-y-3">
      <Input bind:value={rosterSearch} placeholder={$t('scolarite.report.roster_search')} onchange={runRosterSearch} />

      {#if isRosterLoading}
        <p class="ui:text-muted-foreground text-sm">{$t('scolarite.report.roster_loading')}</p>
      {:else if rosterResults.length === 0}
        <p class="ui:text-muted-foreground text-sm">{$t('scolarite.report.roster_empty')}</p>
      {:else}
        <ul class="divide-y rounded-md border">
          {#each rosterResults as member (member.id)}
            <li class="flex items-center justify-between gap-3 p-2" class:opacity-60={!member.profileId}>
              <div class="min-w-0">
                <p class="truncate text-sm font-medium">{member.name}</p>
                <p class="ui:text-muted-foreground truncate text-xs">{member.email}</p>
              </div>

              <!-- No profile row yet, so no mark can point at them: say why
                   rather than leave a freshly imported class looking empty. -->
              {#if !member.profileId}
                <span class="ui:text-muted-foreground shrink-0 text-xs">
                  {$t(rosterUnavailableLabelKey(member.status))}
                </span>
              {:else}
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={knownProfileIds.has(member.profileId)}
                  onclick={() => addStudent(member)}
                >
                  {knownProfileIds.has(member.profileId)
                    ? $t('scolarite.report.roster_added')
                    : $t('scolarite.report.roster_add')}
                </Button>
              {/if}
            </li>
          {/each}
        </ul>
      {/if}
    </div>

    <Dialog.Footer>
      <Button onclick={() => (isRosterOpen = false)}>{$t('scolarite.actions.done')}</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
