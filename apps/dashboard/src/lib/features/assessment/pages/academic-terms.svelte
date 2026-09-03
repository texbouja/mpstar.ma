<script lang="ts">
  import { Badge } from '@cio/ui/base/badge';
  import { Button } from '@cio/ui/base/button';
  import * as Dialog from '@cio/ui/base/dialog';
  import * as Page from '@cio/ui/base/page';
  import * as Table from '@cio/ui/base/table';
  import { Empty } from '@cio/ui/custom/empty';
  import { InputField } from '@cio/ui/custom/input-field';

  import CalendarRangeIcon from '@lucide/svelte/icons/calendar-range';
  import { untrack } from 'svelte';

  import { academicTermApi } from '$features/assessment/api';
  import type { AcademicTermDraft, AcademicTermItem, AcademicTermList } from '$features/assessment/utils/types';
  import { findTermConflicts, isTermDraftComplete } from '$features/assessment/utils/academic-term-utils';
  import { t } from '$lib/utils/functions/translations';

  interface Props {
    initialTerms: AcademicTermList;
    canPlan: boolean;
  }

  let { initialTerms, canPlan }: Props = $props();

  const terms = $derived(academicTermApi.terms);
  const currentTermId = $derived(academicTermApi.currentTermId);

  /** The row being edited, `'new'` while adding one, `null` when the table is at rest. */
  let editingId = $state<string | null>(null);
  let termToDelete = $state<AcademicTermItem | null>(null);

  const draft = $state<AcademicTermDraft>({ name: '', startsOn: '', endsOn: '' });

  // Seeding, not syncing: the route keys this component on the organization.
  untrack(() => {
    academicTermApi.terms = initialTerms.terms;
    academicTermApi.currentTermId = initialTerms.currentTermId;
  });

  /**
   * The periods this draft would collide with. Computed here as well as on the
   * server so the refusal can name the conflict: the screen already holds the
   * list, the server only holds the rule.
   */
  const editedTermId = $derived(editingId === 'new' ? undefined : (editingId ?? undefined));
  const conflicts = $derived(isTermDraftComplete(draft) ? findTermConflicts(draft, terms, editedTermId) : []);

  const conflictNames = $derived(conflicts.map((term) => term.name).join(', '));
  const canSave = $derived(isTermDraftComplete(draft) && conflicts.length === 0);

  function startCreate() {
    academicTermApi.reset();
    draft.name = '';
    draft.startsOn = '';
    draft.endsOn = '';
    editingId = 'new';
  }

  function startEdit(term: AcademicTermItem) {
    academicTermApi.reset();
    draft.name = term.name;
    draft.startsOn = term.startsOn;
    draft.endsOn = term.endsOn;
    editingId = term.id;
  }

  function cancelEdit() {
    editingId = null;
  }

  async function save() {
    if (!canSave || !editingId) return;

    const payload = { name: draft.name.trim(), startsOn: draft.startsOn, endsOn: draft.endsOn };
    const saved =
      editingId === 'new' ? await academicTermApi.create(payload) : await academicTermApi.update(editingId, payload);

    if (saved) {
      editingId = null;
    }
  }

  function handleDeleteOpenChange(isOpen: boolean) {
    if (!isOpen) {
      termToDelete = null;
    }
  }

  async function confirmDelete() {
    if (!termToDelete) return;

    const removed = await academicTermApi.remove(termToDelete.id);
    if (removed) {
      termToDelete = null;
    }
  }
</script>

{#snippet draftRow()}
  <Table.Row>
    <Table.Cell>
      <InputField
        label={$t('scolarite.terms.fields.name')}
        labelClassName="sr-only"
        bind:value={draft.name}
        placeholder={$t('scolarite.terms.fields.name_placeholder')}
        errorMessage={academicTermApi.errors.name}
      />
    </Table.Cell>
    <Table.Cell>
      <InputField
        label={$t('scolarite.terms.fields.starts_on')}
        labelClassName="sr-only"
        type="date"
        bind:value={draft.startsOn}
      />
    </Table.Cell>
    <Table.Cell>
      <InputField
        label={$t('scolarite.terms.fields.ends_on')}
        labelClassName="sr-only"
        type="date"
        bind:value={draft.endsOn}
        errorMessage={academicTermApi.errors.endsOn}
      />
    </Table.Cell>
    <Table.Cell class="text-right">
      <div class="flex items-center justify-end gap-2">
        <Button variant="secondary" size="sm" onclick={cancelEdit}>{$t('scolarite.actions.cancel')}</Button>
        <Button size="sm" onclick={save} disabled={!canSave} loading={academicTermApi.isLoading}>
          {$t('scolarite.actions.save')}
        </Button>
      </div>
    </Table.Cell>
  </Table.Row>
  {#if conflicts.length > 0}
    <Table.Row>
      <Table.Cell colspan={4}>
        <p class="ui:text-destructive text-sm">
          {$t('scolarite.terms.overlap', { terms: conflictNames })}
        </p>
      </Table.Cell>
    </Table.Row>
  {/if}
{/snippet}

<Page.Root class="w-full">
  <Page.Header>
    <Page.HeaderContent>
      <Page.Title>{$t('scolarite.terms.heading')}</Page.Title>
      <Page.Subtitle>{$t('scolarite.terms.subtitle')}</Page.Subtitle>
    </Page.HeaderContent>
    {#if canPlan}
      <Page.Action>
        <Button onclick={startCreate} disabled={editingId !== null}>{$t('scolarite.terms.actions.create')}</Button>
      </Page.Action>
    {/if}
  </Page.Header>

  <Page.Body>
    {#snippet child()}
      <div class="space-y-4">
        {#if terms.length === 0 && editingId === null}
          <Empty
            title={$t('scolarite.terms.empty.title')}
            description={canPlan
              ? $t('scolarite.terms.empty.description')
              : $t('scolarite.terms.empty.description_readonly')}
            icon={CalendarRangeIcon}
            variant="page"
          >
            {#if canPlan}
              <Button onclick={startCreate}>{$t('scolarite.terms.actions.create')}</Button>
            {/if}
          </Empty>
        {:else}
          <div class="rounded-md border">
            <Table.Root>
              <Table.Header>
                <Table.Row>
                  <Table.Head>{$t('scolarite.terms.table.name')}</Table.Head>
                  <Table.Head>{$t('scolarite.terms.table.starts_on')}</Table.Head>
                  <Table.Head>{$t('scolarite.terms.table.ends_on')}</Table.Head>
                  <Table.Head class="text-right">{$t('scolarite.table.action')}</Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {#each terms as term (term.id)}
                  {#if editingId === term.id}
                    {@render draftRow()}
                  {:else}
                    <Table.Row>
                      <Table.Cell class="font-medium">
                        <div class="flex items-center gap-2">
                          {term.name}
                          {#if term.id === currentTermId}
                            <Badge variant="secondary">{$t('scolarite.terms.current')}</Badge>
                          {/if}
                        </div>
                      </Table.Cell>
                      <Table.Cell class="ui:text-muted-foreground tabular-nums">{term.startsOn}</Table.Cell>
                      <Table.Cell class="ui:text-muted-foreground tabular-nums">{term.endsOn}</Table.Cell>
                      <Table.Cell class="text-right">
                        {#if canPlan}
                          <div class="flex items-center justify-end gap-2">
                            <Button
                              variant="secondary"
                              size="sm"
                              onclick={() => startEdit(term)}
                              disabled={editingId !== null}
                            >
                              {$t('scolarite.actions.edit')}
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              onclick={() => (termToDelete = term)}
                              disabled={editingId !== null}
                            >
                              {$t('scolarite.terms.actions.delete')}
                            </Button>
                          </div>
                        {/if}
                      </Table.Cell>
                    </Table.Row>
                  {/if}
                {/each}

                {#if editingId === 'new'}
                  {@render draftRow()}
                {/if}
              </Table.Body>
            </Table.Root>
          </div>

          {#if terms.length > 0 && currentTermId === null}
            <p class="ui:text-muted-foreground text-sm">{$t('scolarite.terms.none_current')}</p>
          {/if}
        {/if}
      </div>
    {/snippet}
  </Page.Body>
</Page.Root>

<Dialog.Root open={termToDelete !== null} onOpenChange={handleDeleteOpenChange}>
  <Dialog.Content class="sm:max-w-md">
    <Dialog.Header>
      <Dialog.Title>{$t('scolarite.terms.delete.title')}</Dialog.Title>
      <Dialog.Description>
        {$t('scolarite.terms.delete.description', { name: termToDelete?.name ?? '' })}
      </Dialog.Description>
    </Dialog.Header>
    <Dialog.Footer>
      <Button variant="secondary" onclick={() => (termToDelete = null)}>{$t('scolarite.actions.cancel')}</Button>
      <Button onclick={confirmDelete} loading={academicTermApi.isLoading}>
        {$t('scolarite.terms.actions.delete')}
      </Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
