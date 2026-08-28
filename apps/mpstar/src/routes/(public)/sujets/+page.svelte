<script lang="ts">
  import { formatCount, matiereLabel, t } from '$lib/i18n';

  let { data } = $props();

  const library = $derived(data.library);
  const active = $derived(data.active);
  const pagination = $derived(library.pagination);

  /** Rebuilds the query string so every control is a plain link or form submit. */
  function pageHref(page: number): string {
    const params = new URLSearchParams(active as Record<string, string>);
    params.set('page', String(page));

    return `/sujets?${params.toString()}`;
  }
</script>

<svelte:head>
  <title>{t.papersTitle} · {t.siteName}</title>
  <meta name="description" content={t.papersLead} />
</svelte:head>

<div class="page">
  <div>
    <h1>{t.papersTitle}</h1>
    <p class="lead">{t.papersLead}</p>
  </div>

  <div class="layout">
    <form class="panel" method="GET" action="/sujets">
      <h2>{t.filters}</h2>

      <div class="field">
        <label for="q">{t.search}</label>
        <input id="q" name="q" type="search" placeholder={t.searchPlaceholder} value={active.q ?? ''} />
      </div>

      <div class="field">
        <label for="matiere">{t.matiere}</label>
        <select id="matiere" name="matiere">
          <option value="">—</option>
          {#each library.facets.matiere as facet (facet.value)}
            <option value={facet.value} selected={active.matiere === facet.value}>
              {matiereLabel(facet.value)} ({facet.count})
            </option>
          {/each}
        </select>
      </div>

      <div class="field">
        <label for="filiere">{t.filiere}</label>
        <select id="filiere" name="filiere">
          <option value="">—</option>
          {#each library.facets.filiere as facet (facet.value)}
            <option value={facet.value} selected={active.filiere === facet.value}>
              {facet.value} ({facet.count})
            </option>
          {/each}
        </select>
      </div>

      <div class="field">
        <label for="concours">{t.concours}</label>
        <select id="concours" name="concours">
          <option value="">—</option>
          {#each library.facets.concours as facet (facet.value)}
            <option value={facet.value} selected={active.concours === facet.value}>
              {facet.value} ({facet.count})
            </option>
          {/each}
        </select>
      </div>

      <div class="field">
        <label for="annee">{t.annee}</label>
        <select id="annee" name="annee">
          <option value="">—</option>
          {#each library.facets.annee as facet (facet.value)}
            <option value={facet.value} selected={active.annee === facet.value}>
              {facet.value} ({facet.count})
            </option>
          {/each}
        </select>
      </div>

      <div class="btn-row">
        <button class="btn" type="submit">{t.apply}</button>
        <a class="btn secondary" href="/sujets">{t.clearFilters}</a>
      </div>
    </form>

    <section>
      <div class="result-head">
        <h2>{t.papersTitle}</h2>
        <span class="count">{formatCount(pagination.total)}</span>
      </div>

      {#if library.items.length === 0}
        <div class="panel empty">
          <strong>{t.empty}</strong>
          {t.emptyHint}
        </div>
      {:else}
        <div class="cards">
          {#each library.items as paper (paper.id)}
            <a class="card" href="/sujets/{paper.slug}">
              <h3>{paper.title}</h3>
              {#if paper.description}
                <p>{paper.description}</p>
              {/if}
              <div class="meta">
                <span class="chip accent">{matiereLabel(paper.matiere)}</span>
                <span class="chip">{paper.filiere}</span>
                <span class="chip">{paper.concours}</span>
                <span class="chip">{paper.annee}</span>
                <span class="chip">{paper.epreuve}</span>
              </div>
            </a>
          {/each}
        </div>

        {#if pagination.totalPages > 1}
          <nav class="pager">
            {#if pagination.page > 1}
              <a class="btn secondary" href={pageHref(pagination.page - 1)}>{t.previous}</a>
            {/if}
            <span
              >{t.pageOf
                .replace('{page}', String(pagination.page))
                .replace('{total}', String(pagination.totalPages))}</span
            >
            {#if pagination.page < pagination.totalPages}
              <a class="btn secondary" href={pageHref(pagination.page + 1)}>{t.next}</a>
            {/if}
          </nav>
        {/if}
      {/if}
    </section>
  </div>
</div>
