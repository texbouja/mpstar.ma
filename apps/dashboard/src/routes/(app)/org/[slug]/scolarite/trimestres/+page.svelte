<script lang="ts">
  import { AcademicTermsPage } from '$features/assessment/pages';
  import { canPlanAssessments } from '$lib/utils/store/org';
  import { t } from '$lib/utils/functions/translations';

  let { data } = $props();
</script>

<svelte:head>
  <title>{t.get('scolarite.terms.heading')} - MPStar</title>
</svelte:head>

<!-- Keyed on the organization: the list seeds a shared API store, so switching
     org must reseed it rather than keep the previous org's terms. -->
{#key data.orgSlug}
  <AcademicTermsPage initialTerms={data.initialTerms} canPlan={$canPlanAssessments} />
{/key}
