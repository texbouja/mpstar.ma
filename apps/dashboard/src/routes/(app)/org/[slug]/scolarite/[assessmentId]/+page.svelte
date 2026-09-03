<script lang="ts">
  import * as Page from '@cio/ui/base/page';
  import { Button } from '@cio/ui/base/button';
  import ArrowLeftIcon from '@lucide/svelte/icons/arrow-left';

  import { AssessmentReportGrid } from '$features/assessment/pages';
  import { assessmentKindLabelKey } from '$features/assessment/utils/assessment-utils';
  import { t } from '$lib/utils/functions/translations';

  let { data } = $props();

  let grid: AssessmentReportGrid | null = $state(null);
  let hasUnsavedChanges = $state(false);
  let isSaving = $state(false);

  async function handleSave() {
    isSaving = true;
    try {
      await grid?.handleSave();
    } finally {
      isSaving = false;
    }
  }

  function handleDiscard() {
    grid?.handleDiscard();
  }
</script>

<svelte:head>
  <title>{data.assessment.title} - MPStar</title>
</svelte:head>

<Page.Root class="w-full">
  <Page.Header>
    <Page.HeaderContent>
      <Page.Title>{data.assessment.title}</Page.Title>
      <Page.Subtitle>
        {$t(assessmentKindLabelKey(data.assessment.kind))} · {data.assessment.heldOn} · {$t(
          'scolarite.table.coefficient'
        )}
        {data.assessment.coefficient} · {$t('scolarite.averages.out_of', { total: data.assessment.pointsTotal })}
      </Page.Subtitle>
    </Page.HeaderContent>
    <Page.Action>
      <Button variant="secondary" href="/org/{data.orgSlug}/scolarite">
        <ArrowLeftIcon size={16} />
        {$t('scolarite.actions.back_to_list')}
      </Button>
    </Page.Action>
  </Page.Header>

  <Page.Body>
    {#snippet child()}
      {#key data.assessment.id}
        <AssessmentReportGrid
          bind:this={grid}
          bind:hasUnsavedChanges
          assessmentId={data.assessment.id}
          initialResults={data.initialResults}
          pointsTotal={data.assessment.pointsTotal}
          cohortStudents={data.cohortStudents}
        />
      {/key}
    {/snippet}
  </Page.Body>

  <Page.SettingsActions
    hasChanges={hasUnsavedChanges}
    loading={isSaving}
    disabled={isSaving}
    statusLabel={$t('common.unsaved_changes.label')}
    discardLabel={$t('common.discard')}
    saveLabel={$t('common.save_changes')}
    onSave={handleSave}
    onDiscard={handleDiscard}
  />
</Page.Root>
