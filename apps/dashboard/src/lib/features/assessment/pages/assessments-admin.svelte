<script lang="ts">
  import { Badge } from '@cio/ui/base/badge';
  import { Button } from '@cio/ui/base/button';
  import * as Dialog from '@cio/ui/base/dialog';
  import * as Page from '@cio/ui/base/page';
  import * as Select from '@cio/ui/base/select';
  import * as Table from '@cio/ui/base/table';
  import { Empty } from '@cio/ui/custom/empty';
  import { CheckboxField } from '@cio/ui/custom/checkbox-field';
  import { InputField } from '@cio/ui/custom/input-field';

  import GraduationCapIcon from '@lucide/svelte/icons/graduation-cap';
  import { untrack } from 'svelte';

  import { assessmentApi } from '$features/assessment/api';
  import type { AssessmentDraft, AssessmentListItem, SubjectItem } from '$features/assessment/utils/types';
  import { assessmentKindLabelKey, numericFieldText } from '$features/assessment/utils/assessment-utils';
  import {
    buildNiveauShortcuts,
    cohortNiveauLabel,
    onlyClasses,
    type TargetableCohort
  } from '$features/assessment/utils/cohort-target-utils';
  import { t } from '$lib/utils/functions/translations';
  import { ASSESSMENT_KINDS } from '@cio/utils/validation/assessment';
  import { Checkbox } from '@cio/ui/base/checkbox';
  import { SvelteSet } from 'svelte/reactivity';

  interface Props {
    initialAssessments: AssessmentListItem[];
    subjects: SubjectItem[];
    cohorts: TargetableCohort[];
    orgSlug: string;
    canPlan: boolean;
    /** Whether the averages page is reachable — reading the ledger is enough, its portée is the API's business. */
    canReadLedger: boolean;
    /** Whether marks may be written here. A teacher reads them; the action says so rather than disappearing. */
    canReport: boolean;
    canDelete: boolean;
  }

  let { initialAssessments, subjects, cohorts, orgSlug, canPlan, canReadLedger, canReport, canDelete }: Props =
    $props();

  /** Only cohorts bearing a niveau: a cohort without one is a grouping, not a class. */
  const classes = $derived(onlyClasses(cohorts));
  const niveauShortcuts = $derived(buildNiveauShortcuts(classes));

  /**
   * The classes this paper is aimed at. A set, because a DS commun targets every
   * class of a niveau and the form has to hold several.
   */
  const selectedCohortIds = new SvelteSet<string>();

  const assessments = $derived(assessmentApi.assessments);

  let isModalOpen = $state(false);
  let modalMode = $state<'create' | 'edit'>('create');
  let editingId = $state<string | null>(null);

  /** The paper the confirmation dialog is about, `null` when nothing is being deleted. */
  let assessmentToDelete = $state<AssessmentListItem | null>(null);

  const NO_SUBJECT = 'none';

  const fields: AssessmentDraft = $state({
    kind: ASSESSMENT_KINDS[0],
    title: '',
    heldOn: new Date().toISOString().slice(0, 10),
    coefficient: '1',
    scheme: '1' as '1' | '2',
    isAnonymous: false,
    subjectId: NO_SUBJECT,
    pointsTotal: '20',
    harmonizedMin: '',
    harmonizedMax: ''
  });

  /** The two targets as text, whatever the number input wrote into them. */
  const harmonizedMinText = $derived(numericFieldText(fields.harmonizedMin));
  const harmonizedMaxText = $derived(numericFieldText(fields.harmonizedMax));

  /**
   * The targets go together. Kept as a derived guard rather than a validation
   * message, because the save button is what should refuse — one target alone is
   * not a typo to correct, it is an unfinished thought.
   */
  const targetsAreCoherent = $derived(
    (harmonizedMinText === '' && harmonizedMaxText === '') ||
      (harmonizedMinText !== '' && harmonizedMaxText !== '' && Number(harmonizedMinText) < Number(harmonizedMaxText))
  );

  const subjectOptions = $derived([
    { value: NO_SUBJECT, label: $t('scolarite.fields.subject_none') },
    ...subjects.map((subject) => ({ value: subject.id, label: subject.name }))
  ]);

  /** True when every class of this niveau is already picked — the shortcut then clears instead of adding. */
  function isNiveauFullySelected(cohortIds: string[]): boolean {
    return cohortIds.every((cohortId) => selectedCohortIds.has(cohortId));
  }

  function toggleNiveau(cohortIds: string[]) {
    const shouldClear = isNiveauFullySelected(cohortIds);

    for (const cohortId of cohortIds) {
      if (shouldClear) {
        selectedCohortIds.delete(cohortId);
      } else {
        selectedCohortIds.add(cohortId);
      }
    }
  }

  function toggleCohort(cohortId: string, checked: boolean) {
    if (checked) {
      selectedCohortIds.add(cohortId);
    } else {
      selectedCohortIds.delete(cohortId);
    }
  }

  // Seeding, not syncing: the route keys this component on the organization.
  untrack(() => {
    assessmentApi.assessments = initialAssessments;
  });

  function resetFields() {
    assessmentApi.reset();
    fields.kind = ASSESSMENT_KINDS[0];
    fields.title = '';
    fields.heldOn = new Date().toISOString().slice(0, 10);
    fields.coefficient = '1';
    fields.scheme = '1';
    fields.isAnonymous = false;
    fields.subjectId = NO_SUBJECT;
    fields.pointsTotal = '20';
    fields.harmonizedMin = '';
    fields.harmonizedMax = '';
    selectedCohortIds.clear();
  }

  function openCreate() {
    resetFields();
    modalMode = 'create';
    editingId = null;
    isModalOpen = true;
  }

  function openEdit(assessment: AssessmentListItem) {
    assessmentApi.reset();
    modalMode = 'edit';
    editingId = assessment.id;
    fields.kind = assessment.kind;
    fields.title = assessment.title;
    fields.heldOn = assessment.heldOn;
    fields.coefficient = String(assessment.coefficient);
    fields.scheme = String(assessment.scheme) === '2' ? '2' : '1';
    fields.isAnonymous = assessment.isAnonymous;
    fields.subjectId = assessment.subjectId ?? NO_SUBJECT;
    fields.pointsTotal = String(assessment.pointsTotal);
    fields.harmonizedMin = assessment.harmonizedMin === null ? '' : String(assessment.harmonizedMin);
    fields.harmonizedMax = assessment.harmonizedMax === null ? '' : String(assessment.harmonizedMax);

    selectedCohortIds.clear();
    for (const cohort of assessment.cohorts) {
      selectedCohortIds.add(cohort.cohortId);
    }

    isModalOpen = true;
  }

  function handleOpenChange(isOpen: boolean) {
    isModalOpen = isOpen;

    if (!isOpen) {
      resetFields();
      editingId = null;
    }
  }

  async function handleSubmit() {
    const scheme = fields.scheme === '2' ? 2 : 1;
    const payload = {
      kind: fields.kind,
      title: fields.title,
      heldOn: fields.heldOn,
      coefficient: Number(fields.coefficient),
      scheme: scheme as 1 | 2,
      isAnonymous: scheme === 2 ? fields.isAnonymous : false,
      subjectId: fields.subjectId === NO_SUBJECT ? null : fields.subjectId,
      cohortIds: [...selectedCohortIds],
      pointsTotal: Number(fields.pointsTotal) || 20,
      harmonizedMin: harmonizedMinText === '' ? null : Number(harmonizedMinText),
      harmonizedMax: harmonizedMaxText === '' ? null : Number(harmonizedMaxText)
    };

    const saved =
      modalMode === 'edit' && editingId
        ? await assessmentApi.update(editingId, payload)
        : await assessmentApi.create(payload);

    if (saved) {
      handleOpenChange(false);
    }
  }

  function handleDeleteOpenChange(isOpen: boolean) {
    if (!isOpen) {
      assessmentToDelete = null;
    }
  }

  async function confirmDelete() {
    if (!assessmentToDelete) return;

    const removed = await assessmentApi.remove(assessmentToDelete.id);
    if (removed) {
      assessmentToDelete = null;
    }
  }
</script>

<Page.Root class="w-full">
  <Page.Header>
    <Page.HeaderContent>
      <Page.Title>{$t('scolarite.heading')}</Page.Title>
      <Page.Subtitle>{$t('scolarite.subtitle')}</Page.Subtitle>
    </Page.HeaderContent>
    <Page.Action>
      {#if canReadLedger}
        <Button variant="secondary" href="/org/{orgSlug}/scolarite/moyennes">
          {$t('scolarite.actions.view_averages')}
        </Button>
      {/if}
      {#if canPlan}
        <Button onclick={openCreate}>{$t('scolarite.actions.create')}</Button>
      {/if}
    </Page.Action>
  </Page.Header>

  <Page.Body>
    {#snippet child()}
      <div class="space-y-4">
        {#if assessments.length === 0}
          <Empty
            title={$t('scolarite.empty.title')}
            description={canPlan ? $t('scolarite.empty.description') : $t('scolarite.empty.description_readonly')}
            icon={GraduationCapIcon}
            variant="page"
          >
            {#if canPlan}
              <Button onclick={openCreate}>{$t('scolarite.actions.create')}</Button>
            {/if}
          </Empty>
        {:else}
          <div class="rounded-md border">
            <Table.Root>
              <Table.Header>
                <Table.Row>
                  <Table.Head>{$t('scolarite.table.title')}</Table.Head>
                  <Table.Head>{$t('scolarite.table.kind')}</Table.Head>
                  <Table.Head>{$t('scolarite.table.subject')}</Table.Head>
                  <Table.Head>{$t('scolarite.table.classes')}</Table.Head>
                  <Table.Head>{$t('scolarite.table.held_on')}</Table.Head>
                  <Table.Head class="text-right">{$t('scolarite.table.coefficient')}</Table.Head>
                  <Table.Head class="text-right">{$t('scolarite.table.action')}</Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {#each assessments as assessment (assessment.id)}
                  <Table.Row>
                    <Table.Cell class="font-medium">{assessment.title}</Table.Cell>
                    <Table.Cell>
                      <Badge variant="secondary">{$t(assessmentKindLabelKey(assessment.kind))}</Badge>
                    </Table.Cell>
                    <Table.Cell>
                      {#if assessment.subjectName}
                        {assessment.subjectName}
                      {:else}
                        <!-- Not an error: assessments predate the subject table. Said out
                             loud so it can be corrected, never silently blank. -->
                        <span class="ui:text-muted-foreground text-sm">{$t('scolarite.table.no_subject')}</span>
                      {/if}
                    </Table.Cell>
                    <Table.Cell>
                      {#if assessment.cohorts.length > 0}
                        <div class="flex flex-wrap gap-1">
                          {#each assessment.cohorts as cohort (cohort.cohortId)}
                            <Badge variant="secondary">{cohort.name}</Badge>
                          {/each}
                        </div>
                      {:else}
                        <span class="ui:text-muted-foreground text-sm">{$t('scolarite.table.no_class')}</span>
                      {/if}
                    </Table.Cell>
                    <Table.Cell class="ui:text-muted-foreground tabular-nums">{assessment.heldOn}</Table.Cell>
                    <Table.Cell class="text-right tabular-nums">{assessment.coefficient}</Table.Cell>
                    <Table.Cell class="text-right">
                      <div class="flex items-center justify-end gap-2">
                        <!-- One door, two errands: the scolarité comes here to
                             enter the marks, a teacher to read his classes. -->
                        <Button variant="secondary" size="sm" href="/org/{orgSlug}/scolarite/{assessment.id}">
                          {canReport ? $t('scolarite.actions.report') : $t('scolarite.actions.read_marks')}
                        </Button>
                        {#if canPlan}
                          <Button variant="secondary" size="sm" onclick={() => openEdit(assessment)}>
                            {$t('scolarite.actions.edit')}
                          </Button>
                        {/if}
                        {#if canDelete}
                          <Button variant="secondary" size="sm" onclick={() => (assessmentToDelete = assessment)}>
                            {$t('scolarite.actions.delete')}
                          </Button>
                        {/if}
                      </div>
                    </Table.Cell>
                  </Table.Row>
                {/each}
              </Table.Body>
            </Table.Root>
          </div>
        {/if}
      </div>
    {/snippet}
  </Page.Body>
</Page.Root>

<Dialog.Root open={isModalOpen} onOpenChange={handleOpenChange}>
  <Dialog.Content class="max-h-[90vh] overflow-y-auto sm:max-w-lg">
    <Dialog.Header>
      <Dialog.Title>
        {modalMode === 'edit' ? $t('scolarite.modal.edit_title') : $t('scolarite.modal.create_title')}
      </Dialog.Title>
      <Dialog.Description>{$t('scolarite.modal.description')}</Dialog.Description>
    </Dialog.Header>

    <div class="space-y-4">
      <div class="space-y-2">
        <p class="text-sm font-medium">{$t('scolarite.fields.kind')}</p>
        <Select.Root type="single" bind:value={fields.kind}>
          <Select.Trigger class="w-full">{$t(assessmentKindLabelKey(fields.kind))}</Select.Trigger>
          <Select.Content>
            {#each ASSESSMENT_KINDS as kind (kind)}
              <Select.Item value={kind}>{$t(assessmentKindLabelKey(kind))}</Select.Item>
            {/each}
          </Select.Content>
        </Select.Root>
      </div>

      <InputField
        label={$t('scolarite.fields.title')}
        bind:value={fields.title}
        errorMessage={assessmentApi.errors.title}
      />

      <div class="space-y-2">
        <p class="text-sm font-medium">{$t('scolarite.fields.subject')}</p>
        <Select.Root type="single" bind:value={fields.subjectId}>
          <Select.Trigger class="w-full">
            {subjectOptions.find((option) => option.value === fields.subjectId)?.label}
          </Select.Trigger>
          <Select.Content>
            {#each subjectOptions as option (option.value)}
              <Select.Item value={option.value}>{option.label}</Select.Item>
            {/each}
          </Select.Content>
        </Select.Root>
        {#if subjects.length === 0}
          <p class="ui:text-muted-foreground text-sm">{$t('scolarite.fields.subject_empty')}</p>
        {/if}
      </div>

      <div class="space-y-2">
        <p class="text-sm font-medium">{$t('scolarite.fields.classes')}</p>
        {#if classes.length === 0}
          <p class="ui:text-muted-foreground text-sm">{$t('scolarite.fields.classes_empty')}</p>
        {:else}
          <!-- A niveau shortcut is resolved here and now: it ticks the classes
               that exist at this moment, and what gets saved is those classes.
               The filter itself is never stored. -->
          {#if niveauShortcuts.length > 0}
            <div class="flex flex-wrap gap-2">
              {#each niveauShortcuts as shortcut (shortcut.niveau)}
                <Button variant="secondary" size="sm" onclick={() => toggleNiveau(shortcut.cohortIds)}>
                  {isNiveauFullySelected(shortcut.cohortIds)
                    ? $t('scolarite.fields.classes_clear_niveau', { niveau: shortcut.niveau })
                    : $t('scolarite.fields.classes_all_niveau', { niveau: shortcut.niveau })}
                </Button>
              {/each}
            </div>
          {/if}

          <div class="max-h-48 space-y-2 overflow-y-auto rounded-md border p-3">
            {#each classes as cohort (cohort.id)}
              <label class="flex items-center gap-3 text-sm">
                <Checkbox
                  checked={selectedCohortIds.has(cohort.id)}
                  onCheckedChange={(checked) => toggleCohort(cohort.id, checked === true)}
                />
                <span class="font-medium">{cohort.name}</span>
                <span class="ui:text-muted-foreground">{cohortNiveauLabel(cohort.niveau)}</span>
              </label>
            {/each}
          </div>
        {/if}
      </div>

      <div class="grid grid-cols-2 gap-4">
        <InputField label={$t('scolarite.fields.held_on')} type="date" bind:value={fields.heldOn} />
        <InputField
          label={$t('scolarite.fields.coefficient')}
          type="number"
          min="0"
          step="0.5"
          bind:value={fields.coefficient}
          errorMessage={assessmentApi.errors.coefficient}
        />
      </div>

      <InputField
        label={$t('scolarite.fields.points_total')}
        type="number"
        min="1"
        step="1"
        bind:value={fields.pointsTotal}
        helperMessage={$t('scolarite.fields.points_total_help')}
        errorMessage={assessmentApi.errors.pointsTotal}
      />

      <!-- The targets are edited after the marks are in: one cannot judge the
           class's showing before the copies are corrected. Hence they live on
           this form for an existing paper, not only at creation. -->
      <div class="space-y-2">
        <p class="text-sm font-medium">{$t('scolarite.fields.harmonization')}</p>
        <div class="grid grid-cols-2 gap-4">
          <InputField
            label={$t('scolarite.fields.harmonized_min')}
            type="number"
            min="0"
            max="20"
            step="0.5"
            bind:value={fields.harmonizedMin}
          />
          <InputField
            label={$t('scolarite.fields.harmonized_max')}
            type="number"
            min="0"
            max="20"
            step="0.5"
            bind:value={fields.harmonizedMax}
          />
        </div>
        <p class="ui:text-muted-foreground text-sm">
          {targetsAreCoherent
            ? $t('scolarite.fields.harmonization_help')
            : $t('scolarite.fields.harmonization_incoherent')}
        </p>
      </div>

      <div class="space-y-2">
        <p class="text-sm font-medium">{$t('scolarite.fields.scheme')}</p>
        <Select.Root type="single" bind:value={fields.scheme}>
          <Select.Trigger class="w-full">{$t(`scolarite.scheme.${fields.scheme}`)}</Select.Trigger>
          <Select.Content>
            <Select.Item value="1">{$t('scolarite.scheme.1')}</Select.Item>
            <Select.Item value="2">{$t('scolarite.scheme.2')}</Select.Item>
          </Select.Content>
        </Select.Root>
      </div>

      {#if fields.scheme === '2'}
        <CheckboxField label={$t('scolarite.fields.is_anonymous')} bind:checked={fields.isAnonymous} isEditable />
      {/if}
    </div>

    <Dialog.Footer>
      <Button variant="secondary" onclick={() => handleOpenChange(false)}>{$t('scolarite.actions.cancel')}</Button>
      <Button onclick={handleSubmit} loading={assessmentApi.isLoading} disabled={!targetsAreCoherent}>
        {$t('scolarite.actions.save')}
      </Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>

<!-- Deleting a paper takes its marks with it (the FK cascades), so the dialog
     says so rather than asking a bare "are you sure?". Only an ADMIN ever sees
     this: the button above is behind `assessment:delete`. -->
<Dialog.Root open={assessmentToDelete !== null} onOpenChange={handleDeleteOpenChange}>
  <Dialog.Content class="sm:max-w-md">
    <Dialog.Header>
      <Dialog.Title>{$t('scolarite.delete.title')}</Dialog.Title>
      <Dialog.Description>
        {$t('scolarite.delete.description', { title: assessmentToDelete?.title ?? '' })}
      </Dialog.Description>
    </Dialog.Header>
    <Dialog.Footer>
      <Button variant="secondary" onclick={() => (assessmentToDelete = null)}>{$t('scolarite.actions.cancel')}</Button>
      <Button onclick={confirmDelete} loading={assessmentApi.isLoading}>{$t('scolarite.actions.delete')}</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
