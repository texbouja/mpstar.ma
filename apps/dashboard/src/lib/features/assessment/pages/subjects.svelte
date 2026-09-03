<script lang="ts">
  import { Button } from '@cio/ui/base/button';
  import * as Dialog from '@cio/ui/base/dialog';
  import * as Page from '@cio/ui/base/page';
  import * as Table from '@cio/ui/base/table';
  import { Empty } from '@cio/ui/custom/empty';
  import { InputField } from '@cio/ui/custom/input-field';

  import BookOpenIcon from '@lucide/svelte/icons/book-open';
  import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
  import ChevronUpIcon from '@lucide/svelte/icons/chevron-up';
  import { untrack } from 'svelte';

  import { subjectApi } from '$features/assessment/api';
  import type { SubjectDraft, SubjectItem } from '$features/assessment/utils/types';
  import { t } from '$lib/utils/functions/translations';

  interface Props {
    initialSubjects: SubjectItem[];
    canPlan: boolean;
  }

  let { initialSubjects, canPlan }: Props = $props();

  const subjects = $derived(subjectApi.subjects);

  /** The row being edited, `'new'` while adding one, `null` when the table is at rest. */
  let editingId = $state<string | null>(null);
  let subjectToDelete = $state<SubjectItem | null>(null);

  const draft = $state<SubjectDraft>({ name: '', shortName: '' });

  // Seeding, not syncing: the route keys this component on the organization.
  untrack(() => {
    subjectApi.subjects = initialSubjects;
  });

  const canSave = $derived(draft.name.trim().length > 0 && draft.shortName.trim().length > 0);

  function startCreate() {
    subjectApi.reset();
    draft.name = '';
    draft.shortName = '';
    editingId = 'new';
  }

  function startEdit(subject: SubjectItem) {
    subjectApi.reset();
    draft.name = subject.name;
    draft.shortName = subject.shortName;
    editingId = subject.id;
  }

  function cancelEdit() {
    editingId = null;
  }

  async function save() {
    if (!canSave || !editingId) return;

    const payload = { name: draft.name.trim(), shortName: draft.shortName.trim() };
    const saved = editingId === 'new' ? await subjectApi.create(payload) : await subjectApi.update(editingId, payload);

    if (saved) {
      editingId = null;
    }
  }

  function handleDeleteOpenChange(isOpen: boolean) {
    if (!isOpen) {
      subjectToDelete = null;
    }
  }

  async function confirmDelete() {
    if (!subjectToDelete) return;

    const removed = await subjectApi.remove(subjectToDelete.id);
    if (removed) {
      subjectToDelete = null;
    }
  }
</script>

{#snippet draftRow()}
  <Table.Row>
    <Table.Cell>
      <InputField
        label={$t('scolarite.subjects.fields.name')}
        labelClassName="sr-only"
        bind:value={draft.name}
        placeholder={$t('scolarite.subjects.fields.name_placeholder')}
        errorMessage={subjectApi.errors.name}
      />
    </Table.Cell>
    <Table.Cell>
      <InputField
        label={$t('scolarite.subjects.fields.short_name')}
        labelClassName="sr-only"
        bind:value={draft.shortName}
        placeholder={$t('scolarite.subjects.fields.short_name_placeholder')}
        errorMessage={subjectApi.errors.shortName}
      />
    </Table.Cell>
    <Table.Cell class="text-right">
      <div class="flex items-center justify-end gap-2">
        <Button variant="secondary" size="sm" onclick={cancelEdit}>{$t('scolarite.actions.cancel')}</Button>
        <Button size="sm" onclick={save} disabled={!canSave} loading={subjectApi.isLoading}>
          {$t('scolarite.actions.save')}
        </Button>
      </div>
    </Table.Cell>
  </Table.Row>
{/snippet}

<Page.Root class="w-full">
  <Page.Header>
    <Page.HeaderContent>
      <Page.Title>{$t('scolarite.subjects.heading')}</Page.Title>
      <Page.Subtitle>{$t('scolarite.subjects.subtitle')}</Page.Subtitle>
    </Page.HeaderContent>
    {#if canPlan}
      <Page.Action>
        <Button onclick={startCreate} disabled={editingId !== null}>{$t('scolarite.subjects.actions.create')}</Button>
      </Page.Action>
    {/if}
  </Page.Header>

  <Page.Body>
    {#snippet child()}
      <div class="space-y-4">
        {#if subjects.length === 0 && editingId === null}
          <Empty
            title={$t('scolarite.subjects.empty.title')}
            description={canPlan
              ? $t('scolarite.subjects.empty.description')
              : $t('scolarite.subjects.empty.description_readonly')}
            icon={BookOpenIcon}
            variant="page"
          >
            {#if canPlan}
              <Button onclick={startCreate}>{$t('scolarite.subjects.actions.create')}</Button>
            {/if}
          </Empty>
        {:else}
          <div class="rounded-md border">
            <Table.Root>
              <Table.Header>
                <Table.Row>
                  <Table.Head>{$t('scolarite.subjects.table.name')}</Table.Head>
                  <Table.Head>{$t('scolarite.subjects.table.short_name')}</Table.Head>
                  <Table.Head class="text-right">{$t('scolarite.table.action')}</Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {#each subjects as subject, index (subject.id)}
                  {#if editingId === subject.id}
                    {@render draftRow()}
                  {:else}
                    <Table.Row>
                      <Table.Cell class="font-medium">{subject.name}</Table.Cell>
                      <Table.Cell class="ui:text-muted-foreground">{subject.shortName}</Table.Cell>
                      <Table.Cell class="text-right">
                        {#if canPlan}
                          <div class="flex items-center justify-end gap-2">
                            <Button
                              variant="secondary"
                              size="icon"
                              aria-label={$t('scolarite.subjects.actions.move_up')}
                              onclick={() => subjectApi.move(subject.id, -1)}
                              disabled={index === 0 || editingId !== null}
                            >
                              <ChevronUpIcon size={16} />
                            </Button>
                            <Button
                              variant="secondary"
                              size="icon"
                              aria-label={$t('scolarite.subjects.actions.move_down')}
                              onclick={() => subjectApi.move(subject.id, 1)}
                              disabled={index === subjects.length - 1 || editingId !== null}
                            >
                              <ChevronDownIcon size={16} />
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              onclick={() => startEdit(subject)}
                              disabled={editingId !== null}
                            >
                              {$t('scolarite.actions.edit')}
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              onclick={() => (subjectToDelete = subject)}
                              disabled={editingId !== null}
                            >
                              {$t('scolarite.subjects.actions.delete')}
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
        {/if}
      </div>
    {/snippet}
  </Page.Body>
</Page.Root>

<Dialog.Root open={subjectToDelete !== null} onOpenChange={handleDeleteOpenChange}>
  <Dialog.Content class="sm:max-w-md">
    <Dialog.Header>
      <Dialog.Title>{$t('scolarite.subjects.delete.title')}</Dialog.Title>
      <Dialog.Description>
        {$t('scolarite.subjects.delete.description', { name: subjectToDelete?.name ?? '' })}
      </Dialog.Description>
    </Dialog.Header>
    <Dialog.Footer>
      <Button variant="secondary" onclick={() => (subjectToDelete = null)}>{$t('scolarite.actions.cancel')}</Button>
      <Button onclick={confirmDelete} loading={subjectApi.isLoading}>
        {$t('scolarite.subjects.actions.delete')}
      </Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
