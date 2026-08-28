<script lang="ts">
  import { t } from '$lib/i18n';

  let { form } = $props();
</script>

<svelte:head><title>{t.signIn} · {t.siteName}</title></svelte:head>

<div class="page">
  <form class="panel auth-card" method="POST">
    <h1>{t.signIn}</h1>

    {#if form?.invalid}
      <p class="error">{t.signInError}</p>
    {/if}

    <div class="field">
      <label for="email">{t.email}</label>
      <input id="email" name="email" type="email" autocomplete="email" required value={form?.email ?? ''} />
    </div>

    <div class="field">
      <label for="password">{t.password}</label>
      <input id="password" name="password" type="password" autocomplete="current-password" required />
    </div>

    <button class="btn" type="submit">{t.signIn}</button>
  </form>
</div>
