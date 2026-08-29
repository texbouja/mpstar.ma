<script lang="ts">
  import { ExamPapersAdminPage } from '$features/exam-paper/pages';

  let { data } = $props();
</script>

<!-- Keyed on the organization: the list seeds a shared API store, so switching
     org must reseed it rather than keep the previous org's papers on screen. -->
{#key data.orgSlug}
  <ExamPapersAdminPage initialList={data.initialList} orgSlug={data.orgSlug} />
{/key}
