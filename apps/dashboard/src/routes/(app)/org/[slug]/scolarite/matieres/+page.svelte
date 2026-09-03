<script lang="ts">
  import { SubjectsPage } from '$features/assessment/pages';
  import { canPlanAssessments } from '$lib/utils/store/org';
  import { t } from '$lib/utils/functions/translations';

  let { data } = $props();
</script>

<svelte:head>
  <title>{t.get('scolarite.subjects.heading')} - MPStar</title>
</svelte:head>

<!-- Keyed on the organization: the list seeds a shared API store, so switching
     org must reseed it rather than keep the previous org's subjects. -->
{#key data.orgSlug}
  <SubjectsPage initialSubjects={data.initialSubjects} canPlan={$canPlanAssessments} />
{/key}
