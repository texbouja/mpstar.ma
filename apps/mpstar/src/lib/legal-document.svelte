<script lang="ts">
  import { t, type LegalDocument } from '$lib/i18n';

  let { document }: { document: LegalDocument } = $props();
</script>

<svelte:head><title>{document.title} · {t.siteName}</title></svelte:head>

<div class="page legal">
  <h1>{document.title}</h1>
  <p class="lead">{document.lead}</p>
  <p class="muted">{document.updated}</p>

  {#each document.sections as section (section.heading)}
    <section class="panel">
      <h2>{section.heading}</h2>

      {#each section.paragraphs ?? [] as paragraph (paragraph)}
        <p>{paragraph}</p>
      {/each}

      {#if section.bullets}
        <ul>
          {#each section.bullets as bullet (bullet)}
            <li>{bullet}</li>
          {/each}
        </ul>
      {/if}
    </section>
  {/each}
</div>
