<script lang="ts">
  import type { LegalDocument } from '$features/org/utils/legal';
  import { t } from '$lib/utils/functions/translations';

  let { document }: { document: LegalDocument } = $props();

  /** 1-based, because the translation keys read `p1`, `li1` — not `p0`. */
  function keyRange(count: number): number[] {
    return Array.from({ length: count }, (_, index) => index + 1);
  }
</script>

<article class="mx-auto w-full max-w-3xl px-4 py-10 md:px-6">
  <header class="mb-10 space-y-3">
    <h1 class="text-3xl font-semibold">{$t(`${document.key}.title`)}</h1>
    <p class="ui:text-muted-foreground leading-relaxed">{$t(`${document.key}.lead`)}</p>
    <p class="ui:text-muted-foreground text-sm">{$t(`${document.key}.updated`)}</p>
  </header>

  <div class="space-y-10">
    {#each document.sections as section (section.id)}
      {@const sectionKey = `${document.key}.sections.${section.id}`}
      <section class="space-y-3">
        <h2 class="text-xl font-semibold">{$t(`${sectionKey}.heading`)}</h2>

        {#each keyRange(section.paragraphs) as index (index)}
          <p class="ui:text-muted-foreground leading-relaxed">{$t(`${sectionKey}.p${index}`)}</p>
        {/each}

        {#if section.bullets}
          <ul class="ui:text-muted-foreground list-disc space-y-2 pl-5 leading-relaxed">
            {#each keyRange(section.bullets) as index (index)}
              <li>{$t(`${sectionKey}.li${index}`)}</li>
            {/each}
          </ul>
        {/if}
      </section>
    {/each}
  </div>
</article>
