<script lang="ts">
  import { AssessmentAveragesPage } from '$features/assessment/pages';
  import { t } from '$lib/utils/functions/translations';

  let { data } = $props();
</script>

<svelte:head>
  <title>{t.get('scolarite.averages.heading')} - MPStar</title>
</svelte:head>

<!-- Keyed on the organization: the readings seed a shared API store, so
     switching org must reseed it rather than keep the previous org's marks. -->
{#key data.orgSlug}
  <AssessmentAveragesPage
    initialBulletin={data.initialBulletin}
    terms={data.terms}
    currentTermId={data.currentTermId}
    cohorts={data.cohorts}
    grids={data.grids}
    subjects={data.subjects}
    orgSlug={data.orgSlug}
  />
{/key}
