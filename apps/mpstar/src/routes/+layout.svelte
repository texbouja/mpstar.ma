<script lang="ts">
  import '@cio/ui/output.css';
  import '../app.css';
  import { header, legalCommon, t } from '$lib/i18n';

  let { data, children } = $props();

  const currentYear = new Date().getFullYear();
</script>

<header class="site-header">
  <div class="shell">
    <a class="brand" href="/">{t.siteName}</a>
    <span class="brand-tag">{t.tagline}</span>

    <div class="header-actions">
      {#if data.viewer}
        <span class="who">{data.viewer.name}</span>
        {#if data.hasOrganization}
          <a class="btn secondary" href="/app">{header.openApp}</a>
        {/if}
        <form method="POST" action="/deconnexion">
          <button class="btn secondary" type="submit">{header.signOut}</button>
        </form>
      {:else}
        <a class="btn secondary" href="/connexion">{t.signIn}</a>
      {/if}
    </div>
  </div>
</header>

<main class="shell">
  {@render children()}
</main>

<footer class="site-footer">
  <div class="shell">
    <span class="muted">© {currentYear} {t.siteName}</span>
    <nav>
      <a href="/sujets">{t.papersTitle}</a>
      <a href="/confidentialite">{legalCommon.privacyLabel}</a>
      <a href="/conditions">{legalCommon.termsLabel}</a>
      <a href="mailto:{legalCommon.contactEmail}">{legalCommon.contactLabel}</a>
    </nav>
  </div>
</footer>
