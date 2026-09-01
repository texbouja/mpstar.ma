<script lang="ts">
  import { AssessmentAveragesPage } from '$features/assessment/pages';
  import { t } from '$lib/utils/functions/translations';

  let { data } = $props();
</script>

<svelte:head>
  <title>{t.get('scolarite.averages.heading')} - MPStar</title>
</svelte:head>

{#key data.orgSlug}
  <AssessmentAveragesPage initialLedger={data.initialLedger} orgSlug={data.orgSlug} />
{/key}
