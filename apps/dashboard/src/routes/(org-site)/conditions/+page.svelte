<script lang="ts">
  import LegalPage from '$features/org/components/legal-page.svelte';
  import { termsOfServiceDocument } from '$features/org/utils/legal';

  let { data } = $props();
</script>

<LegalPage org={data.org} nav={data.theme.Nav} document={termsOfServiceDocument} />
