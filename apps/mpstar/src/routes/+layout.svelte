<script lang="ts">
  import '@cio/ui/output.css';
  import '../app.css';
  import { t } from '$lib/i18n';

  let { children } = $props();
</script>

<header class="site-header">
  <div class="shell">
    <a class="brand" href="/">{t.siteName}</a>
    <span class="brand-tag">{t.tagline}</span>
  </div>
</header>

<main class="shell">
  {@render children()}
</main>
