<script lang="ts">
  import { page } from '$app/state';
  import { roleLabel, t } from '$lib/i18n';

  let { data, children } = $props();

  /** Navigation is the shell: each role sees only what it can actually reach. */
  const links = $derived([
    { href: '/app', label: t.home },
    ...(data.isTeacher ? [{ href: '/app/classes', label: t.classes }] : []),
    ...(data.isTeacher ? [{ href: '/app/cours', label: t.courses }] : []),
    ...(data.isStudent ? [{ href: '/app/cours', label: t.myCourses }] : []),
    ...(data.isTeacher ? [{ href: '/app/sujets', label: t.importPapers }] : []),
    { href: '/sujets', label: t.papersTitle }
  ]);

  const current = $derived(page.url.pathname);
</script>

<div class="app-bar">
  <div class="shell app-bar-inner">
    <nav class="app-nav">
      {#each links as link (link.href)}
        <a href={link.href} class:active={current === link.href}>{link.label}</a>
      {/each}
    </nav>
    <span class="who">
      {data.user.name || data.user.email}
      <span class="chip">{roleLabel(data.roleId)}</span>
    </span>
  </div>
</div>

{@render children()}
