<script lang="ts">
  import { matiereLabel, t } from '$lib/i18n';

  let { data } = $props();

  const paper = $derived(data.paper);
  const enonce = $derived(paper.resources.find((resource) => resource.kind === 'enonce'));
  const corrige = $derived(paper.resources.find((resource) => resource.kind === 'corrige'));
</script>

<svelte:head>
  <title>{paper.title} · {t.siteName}</title>
  {#if paper.description}
    <meta name="description" content={paper.description} />
  {/if}
</svelte:head>

<div class="page">
  <div>
    <a href="/sujets">← {t.backToList}</a>
    <h1 style="margin-top: 0.75rem">{paper.title}</h1>
    <div class="meta">
      <span class="chip accent">{matiereLabel(paper.matiere)}</span>
      <span class="chip">{paper.filiere}</span>
      <span class="chip">{paper.concours}</span>
      <span class="chip">{paper.annee}</span>
      <span class="chip">{paper.epreuve}</span>
    </div>
    {#if paper.description}
      <p class="lead">{paper.description}</p>
    {/if}
  </div>

  {#each [{ resource: enonce, label: t.enonce }, { resource: corrige, label: t.corrige }] as section (section.label)}
    <section class="resource">
      <h2>{section.label}</h2>

      {#if !section.resource}
        <p class="muted">{section.label === t.corrige ? t.corrigeSoon : '—'}</p>
      {:else if section.resource.format === 'pdf'}
        <div class="resource-body">
          <a class="btn" href="/sujets/{paper.slug}/{section.resource.kind}.pdf">{t.openPdf}</a>
        </div>
      {:else}
        <!-- Sanitized at the write site by the ingest service; see services/exam-paper.ts -->
        <div class="resource-body">{@html section.resource.contentHtml}</div>
      {/if}
    </section>
  {/each}
</div>
