<script lang="ts">
  import { Button } from '@cio/ui/base/button';
  import { Input } from '@cio/ui/base/input';
  import { Label } from '@cio/ui/base/label';
  import { Textarea } from '@cio/ui/base/textarea';
  import { t } from '$lib/i18n';

  let { data, form } = $props();
</script>

<svelte:head><title>{t.manageClasses} · {t.siteName}</title></svelte:head>

<div class="page">
  <div>
    <h1>{t.manageClasses}</h1>
    <p class="lead">{t.manageClassesLead}</p>
  </div>

  <div class="layout">
    <form class="panel" method="POST" action="?/create">
      <h2>{t.newClass}</h2>

      {#if form?.missingName}
        <p class="error">{t.classNameRequired}</p>
      {:else if form?.failed}
        <p class="error">{t.classCreateFailed}</p>
      {:else if form?.created}
        <p class="ok">{t.classCreated}</p>
      {/if}

      <div class="field">
        <Label for="name">{t.className}</Label>
        <Input id="name" name="name" placeholder="MPSI-1" required value={form?.name ?? ''} />
      </div>

      <div class="field">
        <Label for="description">{t.classDescription}</Label>
        <Textarea id="description" name="description" rows={3} />
      </div>

      <Button type="submit">{t.createClass}</Button>
    </form>

    <section>
      <div class="result-head">
        <h2>{t.existingClasses}</h2>
        <span class="count">{data.classes.length}</span>
      </div>

      {#if data.classes.length === 0}
        <div class="panel empty"><strong>{t.noClassYet}</strong>{t.noClassYetHint}</div>
      {:else}
        <div class="cards">
          {#each data.classes as klass (klass.id)}
            <a class="card" href="/app/classes/{klass.id}">
              <h3>{klass.name}</h3>
              {#if klass.description}<p>{klass.description}</p>{/if}
            </a>
          {/each}
        </div>
      {/if}
    </section>
  </div>
</div>
