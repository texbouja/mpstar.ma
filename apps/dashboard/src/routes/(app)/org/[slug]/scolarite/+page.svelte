<script lang="ts">
  import { AssessmentsAdminPage } from '$features/assessment/pages';
  import { canPlanAssessments, canDeleteAssessments, canReadLedger, canReportMarks } from '$lib/utils/store/org';
  import { t } from '$lib/utils/functions/translations';

  let { data } = $props();
</script>

<svelte:head>
  <title>{t.get('scolarite.heading')} - MPStar</title>
</svelte:head>

<!-- Keyed on the organization: the list seeds a shared API store, so switching
     org must reseed it rather than keep the previous org's assessments. -->
{#key data.orgSlug}
  <AssessmentsAdminPage
    initialAssessments={data.initialAssessments}
    subjects={data.subjects}
    cohorts={data.cohorts}
    orgSlug={data.orgSlug}
    canPlan={$canPlanAssessments}
    canReadLedger={$canReadLedger}
    canReport={$canReportMarks}
    canDelete={$canDeleteAssessments}
  />
{/key}
