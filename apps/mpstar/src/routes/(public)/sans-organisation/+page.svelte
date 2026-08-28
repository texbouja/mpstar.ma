<script lang="ts">
  import { t } from '$lib/i18n';
</script>

<svelte:head><title>{t.noOrgTitle} · {t.siteName}</title></svelte:head>

<div class="page">
  <div class="panel empty">
    <strong>{t.noOrgTitle}</strong>
    {t.noOrgBody}
  </div>
</div>
