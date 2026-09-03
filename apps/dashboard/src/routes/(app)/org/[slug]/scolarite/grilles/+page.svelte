<script lang="ts">
  import { CoefficientGridsPage } from '$features/assessment/pages';
  import { canPlanAssessments } from '$lib/utils/store/org';
  import { t } from '$lib/utils/functions/translations';

  let { data } = $props();
</script>

<svelte:head>
  <title>{t.get('scolarite.grids.heading')} - MPStar</title>
</svelte:head>

<!-- Keyed on the organization: the list seeds a shared API store, so switching
     org must reseed it rather than keep the previous org's grids. -->
{#key data.orgSlug}
  <CoefficientGridsPage initialGrids={data.initialGrids} subjects={data.subjects} canPlan={$canPlanAssessments} />
{/key}
