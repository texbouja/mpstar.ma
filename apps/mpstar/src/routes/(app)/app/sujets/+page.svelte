<script lang="ts">
  import { Button } from '@cio/ui/base/button';
  import { t, matiereLabel } from '$lib/i18n';

  let { data, form } = $props();
</script>

<svelte:head><title>{t.importPapers} · {t.siteName}</title></svelte:head>

<div class="page">
  <header>
    <h1>{t.importPapers}</h1>
    <p class="muted">{t.importPapersHint}</p>
  </header>

  <section class="panel">
    <form method="POST" action="?/import" enctype="multipart/form-data" class="stack">
      {#if form?.importError}
        <p class="error">
          {t.importErrors[form.importError]}
          {#if form.importDetail}<br />{form.importDetail}{/if}
        </p>
      {/if}

      {#if form?.imported}
        {@const result = form.imported}
        <div class="import-report">
          <p class="ok">
            {result.created ? t.paperCreated : t.paperUpdated} —
            <a href="/sujets/{result.slug}">{result.title}</a>
          </p>
          <p class="muted">{t.figuresStored} : {result.images}</p>

          <!-- A partial import is the normal case at scale, so what did not go
               through is reported as prominently as what did. -->
          {#if result.skipped.length > 0}
            <ul class="report-list">
              {#each result.skipped as file (file.path)}
                <li class="error">{file.path} — {file.reason}</li>
              {/each}
            </ul>
          {/if}

          {#each result.mathErrors as failure (failure.kind)}
            <p class="error">{failure.kind} · {t.mathErrors} : {failure.expressions.join(' · ')}</p>
          {/each}
        </div>
      {/if}

      <label>
        {t.archiveFile}
        <input type="file" name="archive" accept=".zip,application/zip" required />
      </label>

      <p class="muted archive-shape">{t.archiveShape}</p>

      <div class="btn-row">
        <Button type="submit">{t.importArchive}</Button>
      </div>
    </form>
  </section>

  <section class="panel">
    <h2>{t.papersTitle} <span class="muted">({data.total})</span></h2>

    {#if data.papers.length > 0}
      <ul class="paper-list">
        {#each data.papers as paper (paper.id)}
          <li>
            <a href="/sujets/{paper.slug}">{paper.title}</a>
            <span class="muted">
              {matiereLabel(paper.matiere)} · {paper.filiere} · {paper.concours}
              {paper.annee}
            </span>
            {#if !paper.isPublished}<span class="badge">{t.draft}</span>{/if}
          </li>
        {/each}
      </ul>
    {:else}
      <p class="muted">{t.noPapers}</p>
    {/if}
  </section>
</div>
