<script lang="ts">
  import { Badge } from '@cio/ui/base/badge';
  import { Button } from '@cio/ui/base/button';
  import * as Dialog from '@cio/ui/base/dialog';
  import * as DropdownMenu from '@cio/ui/base/dropdown-menu';
  import { Input } from '@cio/ui/base/input';
  import * as Page from '@cio/ui/base/page';
  import * as Pagination from '@cio/ui/base/pagination';
  import * as Select from '@cio/ui/base/select';
  import * as Table from '@cio/ui/base/table';
  import { Empty } from '@cio/ui/custom/empty';
  import { IconButton } from '@cio/ui/custom/icon-button';
  import { InputField } from '@cio/ui/custom/input-field';
  import { TextareaField } from '@cio/ui/custom/textarea-field';

  import EllipsisVerticalIcon from '@lucide/svelte/icons/ellipsis-vertical';
  import ExternalLinkIcon from '@lucide/svelte/icons/external-link';
  import FileTextIcon from '@lucide/svelte/icons/file-text';
  import UploadIcon from '@lucide/svelte/icons/upload';

  import { examPaperApi } from '$features/exam-paper/api';
  import type { ExamPaperListItem, ExamPaperListResult } from '$features/exam-paper/utils/types';
  import {
    EMPTY_TAXONOMY_FILTER,
    fromFilterValue,
    matiereLabelKey,
    taxonomySummary
  } from '$features/exam-paper/utils/exam-paper-utils';
  import { t } from '$lib/utils/functions/translations';
  import { untrack } from 'svelte';
  import {
    EXAM_PAPER_FILIERES,
    EXAM_PAPER_MATIERES,
    type TExamPaperFiliere,
    type TExamPaperMatiere
  } from '@cio/utils/validation/exam-paper';

  interface Props {
    initialList: ExamPaperListResult;
    orgSlug: string;
  }

  let { initialList, orgSlug }: Props = $props();

  let searchInput = $state('');
  let matiereFilter = $state(EMPTY_TAXONOMY_FILTER);
  let filiereFilter = $state(EMPTY_TAXONOMY_FILTER);
  let anneeFilter = $state(EMPTY_TAXONOMY_FILTER);

  let isPaperModalOpen = $state(false);
  let paperModalMode = $state<'create' | 'edit'>('create');
  let editingPaperId = $state<string | null>(null);

  let isArchiveModalOpen = $state(false);
  let archiveFile = $state<File | null>(null);

  let deletingPaper = $state<ExamPaperListItem | null>(null);

  const fields = $state({
    title: '',
    description: '',
    matiere: EXAM_PAPER_MATIERES[0] as TExamPaperMatiere,
    filiere: EXAM_PAPER_FILIERES[0] as TExamPaperFiliere,
    concours: '',
    annee: String(new Date().getFullYear()),
    epreuve: '',
    isPublished: false
  });

  const papers = $derived(examPaperApi.papers);
  const hasPapers = $derived(papers.length > 0);
  const isFiltered = $derived(
    Boolean(searchInput) ||
      matiereFilter !== EMPTY_TAXONOMY_FILTER ||
      filiereFilter !== EMPTY_TAXONOMY_FILTER ||
      anneeFilter !== EMPTY_TAXONOMY_FILTER
  );

  // Seeding, not syncing: the route keys this component on the organization, so
  // this runs once per mount and every later change comes from the API store.
  untrack(() => {
    examPaperApi.papers = initialList.items;
    examPaperApi.facets = initialList.facets;
    examPaperApi.pagination = initialList.pagination;
  });

  function currentQuery(overrides: { page?: number } = {}) {
    return {
      q: searchInput || undefined,
      matiere: fromFilterValue(matiereFilter) as TExamPaperMatiere | undefined,
      filiere: fromFilterValue(filiereFilter) as TExamPaperFiliere | undefined,
      annee: anneeFilter === EMPTY_TAXONOMY_FILTER ? undefined : Number(anneeFilter),
      page: overrides.page ?? 1
    };
  }

  async function applyFilters() {
    await examPaperApi.list(currentQuery());
  }

  async function goToPage(nextPage: number) {
    if (nextPage === examPaperApi.pagination.page) return;

    await examPaperApi.list(currentQuery({ page: nextPage }));
  }

  function resetFields() {
    examPaperApi.reset();
    fields.title = '';
    fields.description = '';
    fields.matiere = EXAM_PAPER_MATIERES[0];
    fields.filiere = EXAM_PAPER_FILIERES[0];
    fields.concours = '';
    fields.annee = String(new Date().getFullYear());
    fields.epreuve = '';
    fields.isPublished = false;
  }

  function openCreateModal() {
    resetFields();
    paperModalMode = 'create';
    editingPaperId = null;
    isPaperModalOpen = true;
  }

  function openEditModal(paper: ExamPaperListItem) {
    examPaperApi.reset();
    paperModalMode = 'edit';
    editingPaperId = paper.id;
    fields.title = paper.title;
    fields.description = paper.description ?? '';
    fields.matiere = paper.matiere as TExamPaperMatiere;
    fields.filiere = paper.filiere as TExamPaperFiliere;
    fields.concours = paper.concours;
    fields.annee = String(paper.annee);
    fields.epreuve = paper.epreuve;
    fields.isPublished = paper.isPublished;
    isPaperModalOpen = true;
  }

  function handlePaperModalOpenChange(isOpen: boolean) {
    isPaperModalOpen = isOpen;

    if (!isOpen) {
      resetFields();
      editingPaperId = null;
    }
  }

  function handleArchiveModalOpenChange(isOpen: boolean) {
    isArchiveModalOpen = isOpen;

    if (!isOpen) {
      archiveFile = null;
      examPaperApi.archiveReport = null;
    }
  }

  async function handlePaperSubmit() {
    const payload = {
      title: fields.title,
      description: fields.description || undefined,
      matiere: fields.matiere,
      filiere: fields.filiere,
      concours: fields.concours,
      annee: Number(fields.annee),
      epreuve: fields.epreuve,
      isPublished: fields.isPublished
    };

    const saved =
      paperModalMode === 'edit' && editingPaperId
        ? await examPaperApi.update(editingPaperId, payload)
        : await examPaperApi.create(payload);

    if (saved) {
      handlePaperModalOpenChange(false);
    }
  }

  async function togglePublished(paper: ExamPaperListItem) {
    await examPaperApi.update(paper.id, { isPublished: !paper.isPublished });
  }

  async function confirmDelete() {
    if (!deletingPaper) return;

    const removed = await examPaperApi.remove(deletingPaper.id);

    if (removed) {
      deletingPaper = null;
    }
  }

  function handleArchiveSelected(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    archiveFile = input.files?.[0] ?? null;
  }

  async function submitArchive() {
    if (!archiveFile) return;

    await examPaperApi.importArchive(archiveFile);
  }
</script>

<Page.Root class="w-full">
  <Page.Header>
    <Page.HeaderContent>
      <Page.Title>{$t('exam_papers.heading')}</Page.Title>
      <Page.Subtitle>{$t('exam_papers.subtitle')}</Page.Subtitle>
    </Page.HeaderContent>
    <Page.Action>
      <Button variant="secondary" onclick={() => (isArchiveModalOpen = true)}>
        <UploadIcon size={16} />
        {$t('exam_papers.actions.import_archive')}
      </Button>
      <Button onclick={openCreateModal}>{$t('exam_papers.actions.create')}</Button>
    </Page.Action>
  </Page.Header>

  <Page.Body>
    {#snippet child()}
      <div class="space-y-4">
        <div class="flex flex-wrap items-center gap-2">
          <Input
            class="max-w-xs"
            placeholder={$t('exam_papers.filters.search')}
            bind:value={searchInput}
            onchange={applyFilters}
          />

          <Select.Root type="single" bind:value={matiereFilter} onValueChange={applyFilters}>
            <Select.Trigger class="w-44">
              {matiereFilter === EMPTY_TAXONOMY_FILTER
                ? $t('exam_papers.filters.all_matieres')
                : $t(matiereLabelKey(matiereFilter))}
            </Select.Trigger>
            <Select.Content>
              <Select.Item value={EMPTY_TAXONOMY_FILTER}>{$t('exam_papers.filters.all_matieres')}</Select.Item>
              {#each EXAM_PAPER_MATIERES as matiere (matiere)}
                <Select.Item value={matiere}>{$t(matiereLabelKey(matiere))}</Select.Item>
              {/each}
            </Select.Content>
          </Select.Root>

          <Select.Root type="single" bind:value={filiereFilter} onValueChange={applyFilters}>
            <Select.Trigger class="w-36">
              {filiereFilter === EMPTY_TAXONOMY_FILTER ? $t('exam_papers.filters.all_filieres') : filiereFilter}
            </Select.Trigger>
            <Select.Content>
              <Select.Item value={EMPTY_TAXONOMY_FILTER}>{$t('exam_papers.filters.all_filieres')}</Select.Item>
              {#each EXAM_PAPER_FILIERES as filiere (filiere)}
                <Select.Item value={filiere}>{filiere}</Select.Item>
              {/each}
            </Select.Content>
          </Select.Root>

          <Select.Root type="single" bind:value={anneeFilter} onValueChange={applyFilters}>
            <Select.Trigger class="w-32">
              {anneeFilter === EMPTY_TAXONOMY_FILTER ? $t('exam_papers.filters.all_annees') : anneeFilter}
            </Select.Trigger>
            <Select.Content>
              <Select.Item value={EMPTY_TAXONOMY_FILTER}>{$t('exam_papers.filters.all_annees')}</Select.Item>
              {#each examPaperApi.facets.annee as facet (facet.value)}
                <Select.Item value={String(facet.value)}>{facet.value} ({facet.count})</Select.Item>
              {/each}
            </Select.Content>
          </Select.Root>
        </div>

        {#if !hasPapers}
          <Empty
            title={isFiltered ? $t('exam_papers.empty.filtered_title') : $t('exam_papers.empty.title')}
            description={isFiltered
              ? $t('exam_papers.empty.filtered_description')
              : $t('exam_papers.empty.description')}
            icon={FileTextIcon}
            variant="page"
          >
            {#if !isFiltered}
              <Button onclick={() => (isArchiveModalOpen = true)}>{$t('exam_papers.actions.import_archive')}</Button>
            {/if}
          </Empty>
        {:else}
          <div class="rounded-md border">
            <Table.Root>
              <Table.Header>
                <Table.Row>
                  <Table.Head>{$t('exam_papers.table.title')}</Table.Head>
                  <Table.Head>{$t('exam_papers.table.matiere')}</Table.Head>
                  <Table.Head>{$t('exam_papers.table.taxonomy')}</Table.Head>
                  <Table.Head>{$t('exam_papers.table.status')}</Table.Head>
                  <Table.Head class="text-right">{$t('exam_papers.table.action')}</Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {#each papers as paper (paper.id)}
                  <Table.Row>
                    <Table.Cell class="font-medium">{paper.title}</Table.Cell>
                    <Table.Cell>{$t(matiereLabelKey(paper.matiere))}</Table.Cell>
                    <Table.Cell class="ui:text-muted-foreground">{taxonomySummary(paper)}</Table.Cell>
                    <Table.Cell>
                      <Badge variant={paper.isPublished ? 'default' : 'secondary'}>
                        {paper.isPublished ? $t('exam_papers.status.published') : $t('exam_papers.status.draft')}
                      </Badge>
                    </Table.Cell>
                    <Table.Cell class="text-right">
                      <div class="flex items-center justify-end gap-1">
                        <IconButton
                          variant="secondary"
                          href="/sujets/{paper.slug}"
                          target="_blank"
                          rel="noopener"
                          tooltip={$t('exam_papers.actions.preview')}
                          aria-label={$t('exam_papers.actions.preview')}
                        >
                          <ExternalLinkIcon size={16} />
                        </IconButton>

                        <DropdownMenu.Root>
                          <DropdownMenu.Trigger>
                            {#snippet child({ props })}
                              <Button
                                {...props}
                                size="icon"
                                variant="secondary"
                                aria-label={$t('exam_papers.table.action')}
                              >
                                <EllipsisVerticalIcon size={16} />
                              </Button>
                            {/snippet}
                          </DropdownMenu.Trigger>
                          <DropdownMenu.Content align="end" class="w-56">
                            <DropdownMenu.Item onclick={() => openEditModal(paper)}>
                              {$t('exam_papers.actions.edit_metadata')}
                            </DropdownMenu.Item>
                            <DropdownMenu.Item>
                              {#snippet child({ props })}
                                <a {...props} href="/org/{orgSlug}/sujets/{paper.id}">
                                  {$t('exam_papers.actions.edit_content')}
                                </a>
                              {/snippet}
                            </DropdownMenu.Item>
                            <DropdownMenu.Item onclick={() => togglePublished(paper)}>
                              {paper.isPublished
                                ? $t('exam_papers.actions.unpublish')
                                : $t('exam_papers.actions.publish')}
                            </DropdownMenu.Item>
                            <DropdownMenu.Separator />
                            <DropdownMenu.Item variant="destructive" onclick={() => (deletingPaper = paper)}>
                              {$t('exam_papers.actions.delete')}
                            </DropdownMenu.Item>
                          </DropdownMenu.Content>
                        </DropdownMenu.Root>
                      </div>
                    </Table.Cell>
                  </Table.Row>
                {/each}
              </Table.Body>
            </Table.Root>
          </div>

          {#if examPaperApi.pagination.totalPages > 1}
            <Pagination.Root
              count={examPaperApi.pagination.total}
              perPage={examPaperApi.pagination.limit}
              page={examPaperApi.pagination.page}
              onPageChange={goToPage}
              class="mt-6"
            >
              {#snippet children({ pages, currentPage })}
                <Pagination.Content>
                  <Pagination.Item>
                    <Pagination.PrevButton />
                  </Pagination.Item>
                  {#each pages as pageItem (pageItem.key)}
                    {#if pageItem.type === 'ellipsis'}
                      <Pagination.Item>
                        <Pagination.Ellipsis />
                      </Pagination.Item>
                    {:else}
                      <Pagination.Item>
                        <Pagination.Link page={pageItem} isActive={currentPage === pageItem.value}>
                          {pageItem.value}
                        </Pagination.Link>
                      </Pagination.Item>
                    {/if}
                  {/each}
                  <Pagination.Item>
                    <Pagination.NextButton />
                  </Pagination.Item>
                </Pagination.Content>
              {/snippet}
            </Pagination.Root>
          {/if}
        {/if}
      </div>
    {/snippet}
  </Page.Body>
</Page.Root>

<Dialog.Root open={isPaperModalOpen} onOpenChange={handlePaperModalOpenChange}>
  <Dialog.Content class="max-h-[90vh] overflow-y-auto sm:max-w-xl">
    <Dialog.Header>
      <Dialog.Title>
        {paperModalMode === 'edit' ? $t('exam_papers.modal.edit_title') : $t('exam_papers.modal.create_title')}
      </Dialog.Title>
      <Dialog.Description>{$t('exam_papers.modal.description')}</Dialog.Description>
    </Dialog.Header>

    <div class="space-y-4">
      <InputField
        label={$t('exam_papers.fields.title')}
        bind:value={fields.title}
        errorMessage={examPaperApi.errors.title}
      />

      <TextareaField label={$t('exam_papers.fields.description')} bind:value={fields.description} />

      <div class="grid grid-cols-2 gap-4">
        <div class="space-y-2">
          <p class="text-sm font-medium">{$t('exam_papers.fields.matiere')}</p>
          <Select.Root type="single" bind:value={fields.matiere}>
            <Select.Trigger class="w-full">{$t(matiereLabelKey(fields.matiere))}</Select.Trigger>
            <Select.Content>
              {#each EXAM_PAPER_MATIERES as matiere (matiere)}
                <Select.Item value={matiere}>{$t(matiereLabelKey(matiere))}</Select.Item>
              {/each}
            </Select.Content>
          </Select.Root>
        </div>

        <div class="space-y-2">
          <p class="text-sm font-medium">{$t('exam_papers.fields.filiere')}</p>
          <Select.Root type="single" bind:value={fields.filiere}>
            <Select.Trigger class="w-full">{fields.filiere}</Select.Trigger>
            <Select.Content>
              {#each EXAM_PAPER_FILIERES as filiere (filiere)}
                <Select.Item value={filiere}>{filiere}</Select.Item>
              {/each}
            </Select.Content>
          </Select.Root>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-4">
        <InputField
          label={$t('exam_papers.fields.concours')}
          bind:value={fields.concours}
          errorMessage={examPaperApi.errors.concours}
        />
        <InputField
          label={$t('exam_papers.fields.annee')}
          type="number"
          bind:value={fields.annee}
          errorMessage={examPaperApi.errors.annee}
        />
      </div>

      <InputField
        label={$t('exam_papers.fields.epreuve')}
        bind:value={fields.epreuve}
        errorMessage={examPaperApi.errors.epreuve}
      />
    </div>

    <Dialog.Footer>
      <Button variant="secondary" onclick={() => handlePaperModalOpenChange(false)}
        >{$t('exam_papers.actions.cancel')}</Button
      >
      <Button onclick={handlePaperSubmit} loading={examPaperApi.isLoading}>{$t('exam_papers.actions.save')}</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>

<Dialog.Root open={isArchiveModalOpen} onOpenChange={handleArchiveModalOpenChange}>
  <Dialog.Content class="max-h-[90vh] overflow-y-auto sm:max-w-xl">
    <Dialog.Header>
      <Dialog.Title>{$t('exam_papers.archive.title')}</Dialog.Title>
      <Dialog.Description>{$t('exam_papers.archive.description')}</Dialog.Description>
    </Dialog.Header>

    <div class="space-y-4">
      <Input type="file" accept=".zip,application/zip" onchange={handleArchiveSelected} />
      <p class="ui:text-muted-foreground text-sm">{$t('exam_papers.archive.shape')}</p>

      {#if examPaperApi.archiveReport}
        {@const report = examPaperApi.archiveReport}
        <div class="space-y-2 rounded-md border p-4">
          <p class="font-medium">
            {report.created ? $t('exam_papers.archive.created') : $t('exam_papers.archive.updated')} — {report.title}
          </p>
          <p class="ui:text-muted-foreground text-sm">
            {$t('exam_papers.archive.figures_stored')} : {report.images}
          </p>

          <!-- A partial import is the normal case at scale, so what did not go
               through is reported as prominently as what did. -->
          {#each report.skipped as file (file.path)}
            <p class="ui:text-destructive text-sm">{file.path} — {file.reason}</p>
          {/each}

          {#each report.mathErrors as failure (failure.kind)}
            <p class="ui:text-destructive text-sm">
              {$t(`exam_papers.resource_kinds.${failure.kind}`)} · {$t('exam_papers.archive.math_errors')} :
              {failure.expressions.join(' · ')}
            </p>
          {/each}
        </div>
      {/if}
    </div>

    <Dialog.Footer>
      <Button variant="secondary" onclick={() => handleArchiveModalOpenChange(false)}
        >{$t('exam_papers.actions.close')}</Button
      >
      <Button onclick={submitArchive} disabled={!archiveFile} loading={examPaperApi.isUploading}>
        {$t('exam_papers.actions.import_archive')}
      </Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>

<Dialog.Root open={Boolean(deletingPaper)} onOpenChange={(isOpen) => !isOpen && (deletingPaper = null)}>
  <Dialog.Content class="sm:max-w-md">
    <Dialog.Header>
      <Dialog.Title>{$t('exam_papers.delete.title')}</Dialog.Title>
      <Dialog.Description>
        {$t('exam_papers.delete.description', { title: deletingPaper?.title ?? '' })}
      </Dialog.Description>
    </Dialog.Header>

    <Dialog.Footer>
      <Button variant="secondary" onclick={() => (deletingPaper = null)}>{$t('exam_papers.actions.cancel')}</Button>
      <Button variant="destructive" onclick={confirmDelete} loading={examPaperApi.isLoading}>
        {$t('exam_papers.actions.delete')}
      </Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
