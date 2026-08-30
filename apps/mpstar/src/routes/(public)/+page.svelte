<script lang="ts">
  import { homePage, t } from '$lib/i18n';
</script>

<svelte:head>
  <title>{t.siteName} · {homePage.title}</title>
  <meta name="description" content={homePage.lead} />
</svelte:head>

<div class="page">
  <div>
    <h1>{homePage.title}</h1>
    <p class="lead">{homePage.lead}</p>
    <p class="muted">{homePage.signInHint}</p>
    <a class="btn" href="/connexion">{t.signIn}</a>
  </div>

  <div class="cards">
    {#each homePage.cards as card (card.title)}
      <a class="card" href={card.href}>
        <h3>{card.title}</h3>
        <p>{card.body}</p>
      </a>
    {/each}
  </div>
</div>
