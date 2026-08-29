<script lang="ts">
  import { Badge } from '@cio/ui/base/badge';
  import { Button } from '@cio/ui/base/button';
  import * as Page from '@cio/ui/base/page';
  import * as Tabs from '@cio/ui/base/tabs';
  import { InputField } from '@cio/ui/custom/input-field';
  import { TextareaField } from '@cio/ui/custom/textarea-field';

  import ExternalLinkIcon from '@lucide/svelte/icons/external-link';

  import { examPaperApi } from '$features/exam-paper/api';
  import type { ExamPaperDetail } from '$features/exam-paper/utils/types';
  import { matiereLabelKey, taxonomySummary } from '$features/exam-paper/utils/exam-paper-utils';
  import { t } from '$lib/utils/functions/translations';
  import { untrack } from 'svelte';

  interface Props {
    paper: ExamPaperDetail;
    orgSlug: string;
  }

  let { paper, orgSlug }: Props = $props();

  const enonce = $derived(paper.resources.find((resource) => resource.kind === 'enonce'));
  const corrige = $derived(paper.resources.find((resource) => resource.kind === 'corrige'));

  // The draft is a snapshot, not a mirror: the route keys this component on the
  // paper, so it is seeded once and the teacher's edits are never overwritten.
  const fields = $state(
    untrack(() => {
      const statement = paper.resources.find((resource) => resource.kind === 'enonce');
      const solution = paper.resources.find((resource) => resource.kind === 'corrige');
      // The preamble belongs to the paper as a whole: an import bundle carries
      // one for both resources, and a corrigé reuses the énoncé's macros.
      const storedMath = statement?.math ?? solution?.math ?? { packages: [], preamble: '' };

      return {
        enonce: statement?.sourceMarkdown ?? '',
        corrige: solution?.sourceMarkdown ?? '',
        packages: storedMath.packages.join(', '),
        preamble: storedMath.preamble
      };
    })
  );

  const saved = $state(untrack(() => ({ ...fields })));

  const hasUnsavedChanges = $derived(
    fields.enonce !== saved.enonce ||
      fields.corrige !== saved.corrige ||
      fields.packages !== saved.packages ||
      fields.preamble !== saved.preamble
  );

  /**
   * A paper with no statement cannot be saved: the route requires markdown, and
   * an empty énoncé would leave the stored one untouched while the screen
   * claimed a save.
   */
  const canSave = $derived(fields.enonce.trim().length > 0);

  // A PDF resource has no markdown behind it, so this screen can only report it:
  // replacing one means importing the paper again.
  const pdfKinds = $derived(
    paper.resources.filter((resource) => resource.format === 'pdf').map((resource) => resource.kind)
  );
  const storedMathErrors = $derived(paper.resources.flatMap((resource) => resource.mathErrors ?? []));
  const mathErrors = $derived(examPaperApi.success ? examPaperApi.lastMathErrors : storedMathErrors);

  function parsePackages(value: string): string[] {
    return value
      .split(',')
      .map((entry) => entry.trim())
      .filter(Boolean);
  }

  function discard() {
    fields.enonce = saved.enonce;
    fields.corrige = saved.corrige;
    fields.packages = saved.packages;
    fields.preamble = saved.preamble;
  }

  async function save() {
    const math = { packages: parsePackages(fields.packages), preamble: fields.preamble };

    const enonceSaved = await examPaperApi.saveResourceMarkdown(paper.id, 'enonce', {
      markdown: fields.enonce,
      math,
      visibility: enonce?.visibility ?? 'public',
      isPublished: enonce?.isPublished ?? true
    });

    if (!enonceSaved) return;

    // Clearing the corrigé removes it: an empty markdown is not a valid resource,
    // and leaving the previous one in place would contradict what the page shows.
    const corrigeSaved = fields.corrige.trim()
      ? await examPaperApi.saveResourceMarkdown(paper.id, 'corrige', {
          markdown: fields.corrige,
          math,
          visibility: corrige?.visibility ?? 'public',
          isPublished: corrige?.isPublished ?? true
        })
      : !corrige || (await examPaperApi.removeResource(paper.id, 'corrige'));

    if (!corrigeSaved) return;

    saved.enonce = fields.enonce;
    saved.corrige = fields.corrige;
    saved.packages = fields.packages;
    saved.preamble = fields.preamble;
  }
</script>

<Page.Root class="w-full">
  <Page.Header>
    <Page.HeaderContent>
      <Page.Title>{paper.title}</Page.Title>
      <Page.Subtitle>
        {$t(matiereLabelKey(paper.matiere))} · {taxonomySummary(paper)}
      </Page.Subtitle>
    </Page.HeaderContent>
    <Page.Action>
      <Button variant="secondary" href="/org/{orgSlug}/sujets">{$t('exam_papers.editor.back')}</Button>
      <Button variant="secondary" href="/sujets/{paper.slug}" target="_blank" rel="noopener">
        <ExternalLinkIcon size={16} />
        {$t('exam_papers.actions.preview')}
      </Button>
    </Page.Action>
  </Page.Header>

  <Page.Body>
    {#snippet child()}
      <div class="space-y-6">
        {#if mathErrors.length > 0}
          <div class="ui:border-destructive/40 ui:bg-destructive/5 space-y-1 rounded-md border p-4">
            <p class="ui:text-destructive font-medium">{$t('exam_papers.editor.math_errors_heading')}</p>
            <p class="ui:text-muted-foreground text-sm">{mathErrors.join(' · ')}</p>
          </div>
        {/if}

        {#if pdfKinds.length > 0}
          <p class="ui:text-muted-foreground text-sm">
            {$t('exam_papers.editor.pdf_notice', {
              kinds: pdfKinds.map((kind) => $t(`exam_papers.resource_kinds.${kind}`)).join(' · ')
            })}
          </p>
        {/if}

        <Tabs.Root value="enonce">
          <Tabs.List>
            <Tabs.Trigger value="enonce">{$t('exam_papers.resource_kinds.enonce')}</Tabs.Trigger>
            <Tabs.Trigger value="corrige">
              {$t('exam_papers.resource_kinds.corrige')}
              {#if !corrige}
                <Badge variant="secondary" class="ml-2">{$t('exam_papers.editor.missing')}</Badge>
              {/if}
            </Tabs.Trigger>
            <Tabs.Trigger value="math">{$t('exam_papers.editor.math_tab')}</Tabs.Trigger>
          </Tabs.List>

          <Tabs.Content value="enonce" class="mt-4">
            <TextareaField
              label={$t('exam_papers.editor.markdown_label')}
              helperMessage={$t('exam_papers.editor.markdown_help')}
              bind:value={fields.enonce}
              rows={24}
              className="font-mono"
            />
          </Tabs.Content>

          <Tabs.Content value="corrige" class="mt-4">
            <TextareaField
              label={$t('exam_papers.editor.markdown_label')}
              helperMessage={$t('exam_papers.editor.corrige_help')}
              bind:value={fields.corrige}
              rows={24}
              className="font-mono"
            />
          </Tabs.Content>

          <Tabs.Content value="math" class="mt-4">
            <div class="space-y-4">
              <InputField
                label={$t('exam_papers.editor.packages_label')}
                helperMessage={$t('exam_papers.editor.packages_help')}
                bind:value={fields.packages}
              />
              <TextareaField
                label={$t('exam_papers.editor.preamble_label')}
                helperMessage={$t('exam_papers.editor.preamble_help')}
                bind:value={fields.preamble}
                rows={12}
                className="font-mono"
              />
            </div>
          </Tabs.Content>
        </Tabs.Root>
      </div>
    {/snippet}
  </Page.Body>

  <Page.SettingsActions
    hasChanges={hasUnsavedChanges}
    loading={examPaperApi.isLoading}
    disabled={!canSave}
    statusLabel={$t('common.unsaved_changes.label')}
    discardLabel={$t('common.discard')}
    saveLabel={$t('common.save_changes')}
    onSave={save}
    onDiscard={discard}
  />
</Page.Root>
