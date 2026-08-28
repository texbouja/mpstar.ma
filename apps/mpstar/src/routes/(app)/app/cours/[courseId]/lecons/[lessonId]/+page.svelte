<script lang="ts">
  import { Button } from '@cio/ui/base/button';
  import { t } from '$lib/i18n';
  import { browser } from '$app/environment';
  import { renderMathInElement } from '@cio/ui/tools/render-math';
  import { onMount, tick } from 'svelte';

  let { data, form } = $props();

  /**
   * The editor is loaded only for the teaching team, and only in the browser.
   * TipTap pulls ProseMirror and its extensions — several hundred kilobytes that
   * a student reading a lesson has no use for. A dynamic import keeps that weight
   * on the one route, for the one role, that needs it.
   */
  const loadEditor = () => import('@cio/ui/custom/editor');

  let draft = $state(data.content);
  let readerEl = $state<HTMLElement>();

  /**
   * Reading view. Content is stored as TipTap HTML with formulas kept as LaTeX in
   * `data-latex`, so the spans arrive empty and KaTeX paints them here — the same
   * mechanism the original dashboard uses.
   */
  onMount(() => {
    if (!readerEl) return;

    void tick().then(() => readerEl && renderMathInElement(readerEl));
  });

  function formatSize(bytes: number) {
    const megabytes = bytes / (1024 * 1024);

    return megabytes >= 1 ? `${megabytes.toFixed(1)} Mo` : `${Math.max(1, Math.round(bytes / 1024))} Ko`;
  }
</script>

<svelte:head><title>{data.lesson.title} · {t.siteName}</title></svelte:head>

<div class="page">
  <div>
    <a href="/app/cours/{data.courseId}">← {t.backToCourse}</a>
    <h1 style="margin-top:0.75rem">{data.lesson.title}</h1>
  </div>

  {#if data.canEdit}
    <form method="POST" action="?/save" class="stack">
      {#if form?.saveFailed}<p class="error">{t.saveFailed}</p>
      {:else if form?.saved}<p class="ok">{t.saved}</p>{/if}

      <!-- The editor writes into this hidden field so the form posts plain HTML. -->
      <input type="hidden" name="content" value={draft} />

      {#if browser}
        {#await loadEditor()}
          <div class="panel muted">{t.loadingEditor}</div>
        {:then Editor}
          <div class="panel editor-shell">
            <Editor.Editor bind:content={draft} placeholder={t.lessonPlaceholder} />
          </div>
        {:catch}
          <div class="panel error">{t.editorFailed}</div>
        {/await}
      {:else}
        <div class="panel muted">{t.loadingEditor}</div>
      {/if}

      <div class="btn-row">
        <Button type="submit">{t.save}</Button>
      </div>
    </form>
  {:else}
    <article class="panel resource-body" bind:this={readerEl}>
      {#if data.content}
        <!-- Sanitized at the write site; see the API's lesson-language service. -->
        {@html data.content}
      {:else}
        <p class="muted">{t.emptyLesson}</p>
      {/if}
    </article>
  {/if}

  <!--
    Resources are markdown written outside the app, typeset at ingest. The HTML
    is inert — no math library loads here, which is why it can sit on the same
    page as the KaTeX-rendered lesson above without the two engines meeting.
  -->
  {#each data.resources as resource (resource.id)}
    <article class="panel resource">
      <header class="resource-head">
        <h2>{resource.title}</h2>
        {#if data.canEdit}
          <form method="POST" action="?/removeResource">
            <input type="hidden" name="resourceId" value={resource.id} />
            <Button type="submit" variant="ghost" size="sm">{t.remove}</Button>
          </form>
        {/if}
      </header>

      {#if data.canEdit && resource.mathErrors?.length}
        <p class="error">{t.mathErrors} : {resource.mathErrors.join(' · ')}</p>
      {/if}

      <div class="resource-body">
        <!-- Sanitized at ingest by the shared academic-markdown pipeline. -->
        {@html resource.contentHtml}
      </div>
    </article>
  {/each}

  {#if data.canEdit}
    <section class="panel">
      <h2>{t.addResource}</h2>
      <p class="muted">{t.addResourceHint}</p>

      <form method="POST" action="?/addResource" enctype="multipart/form-data" class="stack">
        {#if form?.resourceError}<p class="error">{t.resourceErrors[form.resourceError]}</p>{/if}
        {#if form?.resourceMathErrors?.length}
          <p class="error">{t.mathErrors} : {form.resourceMathErrors.join(' · ')}</p>
        {:else if form?.resourceMathErrors}
          <p class="ok">{t.resourceAdded}</p>
        {/if}

        <label>
          {t.resourceTitle}
          <input name="title" required />
        </label>

        <label>
          {t.markdownFile}
          <input type="file" name="markdown" accept=".md,.markdown,text/markdown" required />
        </label>

        <label>
          {t.texPackages}
          <input name="packages" placeholder="physics, mathtools" />
        </label>

        <label>
          {t.preamble}
          <textarea name="preamble" rows="3" placeholder={'\\newcommand{\\norme}[2][]{...}'}></textarea>
        </label>

        <div class="btn-row">
          <Button type="submit">{t.addResource}</Button>
        </div>
      </form>
    </section>
  {/if}

  <section class="panel">
    <h2>{t.documents}</h2>

    {#if data.documents.length > 0}
      <ul class="doc-list">
        {#each data.documents as document (document.key)}
          <li>
            <!-- The link is re-signed at load; it is valid for this page view. -->
            <a href={document.link} download={document.name}>{document.name}</a>
            {#if document.size}<span class="muted">{formatSize(document.size)}</span>{/if}

            {#if data.canEdit}
              <form method="POST" action="?/removeDocument">
                <input type="hidden" name="key" value={document.key} />
                <Button type="submit" variant="ghost" size="sm">{t.remove}</Button>
              </form>
            {/if}
          </li>
        {/each}
      </ul>
    {:else}
      <p class="muted">{t.noDocuments}</p>
    {/if}

    {#if data.canEdit}
      <form method="POST" action="?/addDocument" enctype="multipart/form-data" class="doc-upload">
        {#if form?.uploadError}<p class="error">{t.uploadErrors[form.uploadError]}</p>{/if}

        <input type="file" name="document" required />
        <Button type="submit">{t.attachFile}</Button>
      </form>
    {/if}
  </section>
</div>
