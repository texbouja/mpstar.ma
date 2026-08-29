<script lang="ts">
  import { ExamPaperEditorPage } from '$features/exam-paper/pages';

  let { data } = $props();
</script>

<!-- Keyed on the paper: the editor holds a draft of the markdown, and moving to
     another paper must start from that paper's source, not the previous one's. -->
{#key data.paper.id}
  <ExamPaperEditorPage paper={data.paper} orgSlug={data.orgSlug} />
{/key}
