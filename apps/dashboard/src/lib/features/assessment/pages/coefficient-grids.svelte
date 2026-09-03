<script lang="ts">
  import { Button } from '@cio/ui/base/button';
  import * as Dialog from '@cio/ui/base/dialog';
  import * as Page from '@cio/ui/base/page';
  import * as Table from '@cio/ui/base/table';
  import { Empty } from '@cio/ui/custom/empty';
  import { InputField } from '@cio/ui/custom/input-field';
  import ScaleIcon from '@lucide/svelte/icons/scale';
  import { untrack } from 'svelte';
  import { SvelteMap } from 'svelte/reactivity';

  import { coefficientGridApi } from '$features/assessment/api';
  import type { CoefficientGridItem, SubjectItem } from '$features/assessment/utils/types';
  import { t } from '$lib/utils/functions/translations';

  interface Props {
    initialGrids: CoefficientGridItem[];
    subjects: SubjectItem[];
    canPlan: boolean;
  }

  let { initialGrids, subjects, canPlan }: Props = $props();

  const grids = $derived(coefficientGridApi.grids);

  let selectedGridId = $state<string | null>(null);
  let gridToDelete = $state<CoefficientGridItem | null>(null);
  let isCreateOpen = $state(false);
  let newGridName = $state('');

  /**
   * The weights being edited, keyed by subject. A blank means "no entry", which
   * excludes the subject from this grid — not a zero, which would drag the
   * average down instead of leaving it alone.
   */
  const draftWeights = new SvelteMap<string, string>();

  untrack(() => {
    coefficientGridApi.grids = initialGrids;

    // Seeding the editor with the first grid's weights matters: leaving them
    // blank would make the save bar appear on load, on changes nobody made.
    if (initialGrids[0]) selectGrid(initialGrids[0].id);
  });

  const selectedGrid = $derived(grids.find((grid) => grid.id === selectedGridId) ?? null);

  /** Loads a grid's weights into the editor. Called on an explicit selection, never from an effect. */
  function selectGrid(gridId: string) {
    selectedGridId = gridId;
    draftWeights.clear();

    const grid = grids.find((item) => item.id === gridId);
    for (const entry of grid?.entries ?? []) {
      draftWeights.set(entry.subjectId, String(entry.coefficient));
    }
  }

  const hasChanges = $derived.by(() => {
    if (!selectedGrid) return false;

    const saved = new Map(selectedGrid.entries.map((entry) => [entry.subjectId, String(entry.coefficient)]));
    if (saved.size !== [...draftWeights.values()].filter((value) => value.trim() !== '').length) return true;

    for (const [subjectId, value] of draftWeights) {
      if (value.trim() === '') continue;
      if (saved.get(subjectId) !== value.trim()) return true;
    }

    return false;
  });

  function toEntries() {
    const entries: { subjectId: string; coefficient: number }[] = [];

    for (const [subjectId, value] of draftWeights) {
      const trimmed = value.trim();
      if (trimmed === '') continue;

      const coefficient = Number(trimmed.replace(',', '.'));
      if (!Number.isFinite(coefficient) || coefficient <= 0) continue;

      entries.push({ subjectId, coefficient });
    }

    return entries;
  }

  async function handleSave() {
    if (!selectedGridId) return;

    await coefficientGridApi.saveEntries(selectedGridId, toEntries());
  }

  function handleDiscard() {
    if (selectedGridId) selectGrid(selectedGridId);
  }

  async function handleCreate() {
    const name = newGridName.trim();
    const created = await coefficientGridApi.create(name);
    if (!created) return;

    newGridName = '';
    isCreateOpen = false;

    // Found by name rather than by position: names are unique per organization,
    // whereas the list's order is the grids' own and owes nothing to creation.
    const fresh = coefficientGridApi.grids.find((grid) => grid.name === name);
    if (fresh) selectGrid(fresh.id);
  }

  function handleCreateOpenChange(isOpen: boolean) {
    isCreateOpen = isOpen;

    if (!isOpen) {
      newGridName = '';
      coefficientGridApi.reset();
    }
  }

  /** The copy is what one wants to edit next, so the editor moves onto it. */
  async function handleDuplicate(gridId: string) {
    const before = new Set(coefficientGridApi.grids.map((grid) => grid.id));

    const duplicated = await coefficientGridApi.duplicate(gridId);
    if (!duplicated) return;

    const copy = coefficientGridApi.grids.find((grid) => !before.has(grid.id));
    if (copy) selectGrid(copy.id);
  }

  function handleDeleteOpenChange(isOpen: boolean) {
    if (!isOpen) gridToDelete = null;
  }

  async function confirmDelete() {
    if (!gridToDelete) return;

    const removed = await coefficientGridApi.remove(gridToDelete.id);
    if (!removed) return;

    gridToDelete = null;

    const next = coefficientGridApi.grids[0];
    if (next) {
      selectGrid(next.id);
      return;
    }

    selectedGridId = null;
    draftWeights.clear();
  }
</script>

<Page.Root class="w-full">
  <Page.Header>
    <Page.HeaderContent>
      <Page.Title>{$t('scolarite.grids.heading')}</Page.Title>
      <Page.Subtitle>{$t('scolarite.grids.subtitle')}</Page.Subtitle>
    </Page.HeaderContent>
    {#if canPlan}
      <Page.Action>
        <Button onclick={() => (isCreateOpen = true)}>{$t('scolarite.grids.actions.create')}</Button>
      </Page.Action>
    {/if}
  </Page.Header>

  <Page.Body>
    {#snippet child()}
      <div class="space-y-4">
        {#if grids.length === 0}
          <Empty
            title={$t('scolarite.grids.empty.title')}
            description={canPlan
              ? $t('scolarite.grids.empty.description')
              : $t('scolarite.grids.empty.description_readonly')}
            icon={ScaleIcon}
            variant="page"
          >
            {#if canPlan}
              <Button onclick={() => (isCreateOpen = true)}>{$t('scolarite.grids.actions.create')}</Button>
            {/if}
          </Empty>
        {:else}
          <div class="flex flex-wrap gap-2">
            {#each grids as grid (grid.id)}
              <Button
                variant={grid.id === selectedGridId ? 'default' : 'secondary'}
                size="sm"
                onclick={() => selectGrid(grid.id)}
              >
                {grid.name}
              </Button>
            {/each}
          </div>

          {#if selectedGrid}
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="ui:text-muted-foreground text-sm">{$t('scolarite.grids.absent_is_excluded')}</p>
              {#if canPlan}
                <div class="flex gap-2">
                  <Button variant="secondary" size="sm" onclick={() => handleDuplicate(selectedGrid.id)}>
                    {$t('scolarite.grids.actions.duplicate')}
                  </Button>
                  <Button variant="secondary" size="sm" onclick={() => (gridToDelete = selectedGrid)}>
                    {$t('scolarite.grids.actions.delete')}
                  </Button>
                </div>
              {/if}
            </div>

            {#if subjects.length === 0}
              <p class="ui:text-muted-foreground text-sm">{$t('scolarite.fields.subject_empty')}</p>
            {:else}
              <div class="rounded-md border">
                <Table.Root>
                  <Table.Header>
                    <Table.Row>
                      <Table.Head>{$t('scolarite.grids.table.subject')}</Table.Head>
                      <Table.Head class="w-48">{$t('scolarite.grids.table.coefficient')}</Table.Head>
                    </Table.Row>
                  </Table.Header>
                  <Table.Body>
                    {#each subjects as subject (subject.id)}
                      <Table.Row>
                        <Table.Cell class="font-medium">{subject.name}</Table.Cell>
                        <Table.Cell>
                          <InputField
                            label={$t('scolarite.grids.table.coefficient')}
                            labelClassName="sr-only"
                            type="number"
                            min="0"
                            step="0.5"
                            isDisabled={!canPlan}
                            placeholder={$t('scolarite.grids.excluded')}
                            value={draftWeights.get(subject.id) ?? ''}
                            onInputChange={(event) =>
                              draftWeights.set(subject.id, (event.currentTarget as HTMLInputElement).value)}
                          />
                        </Table.Cell>
                      </Table.Row>
                    {/each}
                  </Table.Body>
                </Table.Root>
              </div>
            {/if}
          {/if}
        {/if}
      </div>
    {/snippet}
  </Page.Body>

  {#if canPlan && selectedGrid}
    <Page.SettingsActions
      {hasChanges}
      loading={coefficientGridApi.isLoading}
      statusLabel={$t('common.unsaved_changes.label')}
      discardLabel={$t('common.discard')}
      saveLabel={$t('common.save_changes')}
      onSave={handleSave}
      onDiscard={handleDiscard}
    />
  {/if}
</Page.Root>

<Dialog.Root open={isCreateOpen} onOpenChange={handleCreateOpenChange}>
  <Dialog.Content class="sm:max-w-md">
    <Dialog.Header>
      <Dialog.Title>{$t('scolarite.grids.create.title')}</Dialog.Title>
      <Dialog.Description>{$t('scolarite.grids.create.description')}</Dialog.Description>
    </Dialog.Header>
    <InputField
      label={$t('scolarite.grids.create.name')}
      bind:value={newGridName}
      placeholder={$t('scolarite.grids.create.name_placeholder')}
      errorMessage={coefficientGridApi.errors.name}
    />
    <Dialog.Footer>
      <Button variant="secondary" onclick={() => handleCreateOpenChange(false)}>{$t('scolarite.actions.cancel')}</Button
      >
      <Button onclick={handleCreate} disabled={!newGridName.trim()} loading={coefficientGridApi.isLoading}>
        {$t('scolarite.actions.save')}
      </Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>

<Dialog.Root open={gridToDelete !== null} onOpenChange={handleDeleteOpenChange}>
  <Dialog.Content class="sm:max-w-md">
    <Dialog.Header>
      <Dialog.Title>{$t('scolarite.grids.delete.title')}</Dialog.Title>
      <Dialog.Description>
        {$t('scolarite.grids.delete.description', { name: gridToDelete?.name ?? '' })}
      </Dialog.Description>
    </Dialog.Header>
    <Dialog.Footer>
      <Button variant="secondary" onclick={() => (gridToDelete = null)}>{$t('scolarite.actions.cancel')}</Button>
      <Button onclick={confirmDelete} loading={coefficientGridApi.isLoading}>
        {$t('scolarite.grids.actions.delete')}
      </Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
