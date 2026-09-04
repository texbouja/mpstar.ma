<script lang="ts">
  import { Badge } from '@cio/ui/base/badge';
  import { Button } from '@cio/ui/base/button';
  import { Checkbox } from '@cio/ui/base/checkbox';
  import * as Dialog from '@cio/ui/base/dialog';
  import * as Page from '@cio/ui/base/page';
  import * as Select from '@cio/ui/base/select';
  import * as Table from '@cio/ui/base/table';
  import { InputField } from '@cio/ui/custom/input-field';

  import ChevronLeftIcon from '@lucide/svelte/icons/chevron-left';
  import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
  import { untrack } from 'svelte';

  import { timetableApi } from '$features/timetable/api';
  import type { SeanceDraft, SeanceItem } from '$features/timetable/utils/types';
  import {
    addWeeks,
    formatTimeRange,
    fromLocalInputValue,
    hourSlots,
    mondayOf,
    seancesAt,
    seancesOutsideGrid,
    toLocalInputValue,
    weekDays,
    weekWindow
  } from '$features/timetable/utils/timetable-utils';
  import type { SubjectItem } from '$features/assessment/utils/types';
  import { t } from '$lib/utils/functions/translations';

  interface Props {
    initialSeances: SeanceItem[];
    /** The classes this reader may draw a timetable on — his own for a teacher. */
    classes: { id: string; name: string; niveau: string }[];
    subjects: SubjectItem[];
    /** Empty for whoever cannot write: the picker is theirs alone. */
    teachingTeam: { profileId: string; name: string; email: string | null }[];
    /** `timetable:write` — laying the timetable down is the scolarité's gesture. */
    canWrite: boolean;
    viewerProfileId: string;
  }

  let { initialSeances, classes, subjects, teachingTeam, canWrite, viewerProfileId }: Props = $props();

  const ALL_CLASSES = '';
  const NO_TEACHER = '';

  let weekStart = $state(mondayOf(new Date()));
  let cohortId = $state(ALL_CLASSES);
  let onlyMine = $state(false);

  const seances = $derived(timetableApi.seances);
  const days = $derived(weekDays(weekStart));
  const hours = hourSlots();
  const offGrid = $derived(seancesOutsideGrid(seances, days));

  const classLabel = $derived(classes.find((klass) => klass.id === cohortId)?.name ?? '');
  const subjectById = $derived(new Map(subjects.map((subject) => [subject.id, subject])));

  // Seeding, not syncing: the route keys this component on the organization.
  untrack(() => {
    timetableApi.seances = initialSeances;
  });

  /** Reads the window the header shows. Every navigation and every filter goes through here. */
  async function reload() {
    const window = weekWindow(weekStart);

    await timetableApi.list({
      ...window,
      ...(cohortId ? { cohortId } : {}),
      ...(onlyMine ? { teacherProfileId: viewerProfileId } : {})
    });
  }

  async function goToWeek(offset: number) {
    weekStart = addWeeks(weekStart, offset);
    await reload();
  }

  async function goToThisWeek() {
    weekStart = mondayOf(new Date());
    await reload();
  }

  async function handleClassChange(value: string) {
    cohortId = value;
    await reload();
  }

  async function handleOnlyMineChange(checked: boolean) {
    onlyMine = checked;
    await reload();
  }

  const weekLabel = $derived(weekStart.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }));

  function dayLabel(day: Date): string {
    return day.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
  }

  // ── The séance form ────────────────────────────────────────────────
  let isFormOpen = $state(false);
  let editingId = $state<string | null>(null);

  const draft = $state<SeanceDraft>({
    cohortId: '',
    subjectId: '',
    teacherProfileId: NO_TEACHER,
    room: '',
    startsAt: '',
    endsAt: ''
  });

  const canSave = $derived(
    draft.cohortId !== '' && draft.subjectId !== '' && draft.startsAt !== '' && draft.endsAt !== ''
  );

  /** A new séance opens on the day and hour the marker clicked, not on today at midnight. */
  function openCreate(day: Date, hour: number) {
    if (!canWrite) return;

    const startsAt = new Date(day);
    startsAt.setHours(hour, 0, 0, 0);
    const endsAt = new Date(startsAt);
    endsAt.setHours(hour + 1);

    timetableApi.reset();
    editingId = null;
    draft.cohortId = cohortId || (classes[0]?.id ?? '');
    draft.subjectId = subjects[0]?.id ?? '';
    draft.teacherProfileId = NO_TEACHER;
    draft.room = '';
    draft.startsAt = toLocalInputValue(startsAt.toISOString());
    draft.endsAt = toLocalInputValue(endsAt.toISOString());
    isFormOpen = true;
  }

  function openEdit(seance: SeanceItem) {
    if (!canWrite) return;

    timetableApi.reset();
    editingId = seance.id;
    draft.cohortId = seance.cohortId;
    draft.subjectId = seance.subjectId;
    draft.teacherProfileId = seance.teacherProfileId ?? NO_TEACHER;
    draft.room = seance.room ?? '';
    draft.startsAt = toLocalInputValue(seance.startsAt);
    draft.endsAt = toLocalInputValue(seance.endsAt);
    isFormOpen = true;
  }

  function handleFormOpenChange(isOpen: boolean) {
    isFormOpen = isOpen;

    if (!isOpen) {
      editingId = null;
    }
  }

  async function save() {
    if (!canSave) return;

    const payload = {
      cohortId: draft.cohortId,
      subjectId: draft.subjectId,
      teacherProfileId: draft.teacherProfileId === NO_TEACHER ? null : draft.teacherProfileId,
      room: draft.room.trim() === '' ? null : draft.room.trim(),
      startsAt: fromLocalInputValue(draft.startsAt),
      endsAt: fromLocalInputValue(draft.endsAt)
    };

    const saved = editingId ? await timetableApi.update(editingId, payload) : await timetableApi.create(payload);

    if (saved) {
      handleFormOpenChange(false);
      await reload();
    }
  }

  async function removeSeance() {
    if (!editingId) return;

    const removed = await timetableApi.remove(editingId);
    if (removed) {
      handleFormOpenChange(false);
      await reload();
    }
  }

  // ── Duplicating the week ───────────────────────────────────────────
  let isDuplicateOpen = $state(false);
  let duplicateUntil = $state('');

  const canDuplicate = $derived(cohortId !== ALL_CLASSES && duplicateUntil !== '');

  function openDuplicate() {
    timetableApi.reset();
    duplicateUntil = '';
    isDuplicateOpen = true;
  }

  /**
   * The gesture writes lines and says how many. Nothing is scheduled: what
   * exists afterwards is séances, each of which moves or is cancelled on its own.
   */
  async function duplicate() {
    if (!canDuplicate) return;

    const created = await timetableApi.duplicateWeek({
      cohortId,
      weekOf: weekStart.toISOString(),
      until: new Date(`${duplicateUntil}T23:59:59`).toISOString()
    });

    if (created > 0) {
      isDuplicateOpen = false;
      await reload();
    }
  }
</script>

<Page.Root class="w-full">
  <Page.Header>
    <Page.HeaderContent>
      <Page.Title>{$t('timetable.heading')}</Page.Title>
      <Page.Subtitle>{$t('timetable.subtitle')}</Page.Subtitle>
    </Page.HeaderContent>
    <Page.Action>
      {#if canWrite}
        <Button variant="secondary" onclick={openDuplicate} disabled={cohortId === ALL_CLASSES}>
          {$t('timetable.actions.duplicate_week')}
        </Button>
        <Button onclick={() => openCreate(weekStart, 8)}>{$t('timetable.actions.create')}</Button>
      {/if}
    </Page.Action>
  </Page.Header>

  <Page.Body>
    {#snippet child()}
      <div class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-2">
            <Button
              variant="secondary"
              size="icon"
              aria-label={$t('timetable.previous_week')}
              onclick={() => goToWeek(-1)}
            >
              <ChevronLeftIcon size={16} />
            </Button>
            <span class="text-sm font-medium">{$t('timetable.week_of', { date: weekLabel })}</span>
            <Button variant="secondary" size="icon" aria-label={$t('timetable.next_week')} onclick={() => goToWeek(1)}>
              <ChevronRightIcon size={16} />
            </Button>
            <Button variant="secondary" size="sm" onclick={goToThisWeek}>{$t('timetable.this_week')}</Button>
          </div>

          <div class="flex flex-wrap items-center gap-3">
            <Select.Root type="single" value={cohortId} onValueChange={handleClassChange}>
              <Select.Trigger class="w-56">{classLabel || $t('timetable.all_classes')}</Select.Trigger>
              <Select.Content>
                <Select.Item value={ALL_CLASSES}>{$t('timetable.all_classes')}</Select.Item>
                {#each classes as klass (klass.id)}
                  <Select.Item value={klass.id}>{klass.name}</Select.Item>
                {/each}
              </Select.Content>
            </Select.Root>

            <!-- The teacher's view is the same grid, filtered on him. -->
            <label class="flex items-center gap-2 text-sm">
              <Checkbox checked={onlyMine} onCheckedChange={(checked) => handleOnlyMineChange(checked === true)} />
              {$t('timetable.only_mine')}
            </label>
          </div>
        </div>

        {#if classes.length === 0}
          <p class="ui:text-muted-foreground text-sm">{$t('timetable.no_class')}</p>
        {/if}

        <div class="overflow-x-auto rounded-md border">
          <Table.Root>
            <Table.Header>
              <Table.Row>
                <Table.Head class="w-20">{$t('timetable.hour')}</Table.Head>
                {#each days as day (day.toDateString())}
                  <Table.Head>{dayLabel(day)}</Table.Head>
                {/each}
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {#each hours as hour (hour)}
                <Table.Row>
                  <Table.Cell class="ui:text-muted-foreground align-top tabular-nums">
                    {String(hour).padStart(2, '0')}:00
                  </Table.Cell>
                  {#each days as day (day.toDateString())}
                    <Table.Cell class="align-top">
                      <div class="space-y-1">
                        {#each seancesAt(seances, day, hour) as seance (seance.id)}
                          <!-- A block says its hours in words: drawing the
                               duration by spanning rows costs a layout that no
                               printer renders the same way twice. -->
                          <button
                            type="button"
                            class="w-full rounded-md border p-2 text-left text-xs"
                            class:cursor-default={!canWrite}
                            onclick={() => openEdit(seance)}
                          >
                            <div class="flex items-center justify-between gap-2">
                              <span class="font-medium">
                                {subjectById.get(seance.subjectId)?.shortName ?? seance.subjectShortName}
                              </span>
                              <Badge variant="secondary">{seance.cohortName}</Badge>
                            </div>
                            <div class="ui:text-muted-foreground tabular-nums">
                              {formatTimeRange(seance.startsAt, seance.endsAt)}
                            </div>
                            <div class="ui:text-muted-foreground">
                              {seance.teacherName ?? $t('timetable.no_teacher')}
                              {#if seance.room}
                                · {seance.room}
                              {/if}
                            </div>
                          </button>
                        {/each}

                        {#if canWrite}
                          <button
                            type="button"
                            class="ui:text-muted-foreground w-full rounded-md border border-dashed p-1 text-xs"
                            aria-label={$t('timetable.actions.create')}
                            onclick={() => openCreate(day, hour)}
                          >
                            +
                          </button>
                        {/if}
                      </div>
                    </Table.Cell>
                  {/each}
                </Table.Row>
              {/each}
            </Table.Body>
          </Table.Root>
        </div>

        {#if offGrid.length > 0}
          <!-- Never dropped in silence: a séance the grid cannot place is still a
               séance somebody has to teach. -->
          <div class="space-y-1 rounded-md border p-3">
            <p class="text-sm font-medium">{$t('timetable.off_grid')}</p>
            {#each offGrid as seance (seance.id)}
              <p class="ui:text-muted-foreground text-sm">
                {new Date(seance.startsAt).toLocaleString('fr-FR')} · {seance.subjectName} · {seance.cohortName}
              </p>
            {/each}
          </div>
        {/if}
      </div>
    {/snippet}
  </Page.Body>
</Page.Root>

<Dialog.Root open={isFormOpen} onOpenChange={handleFormOpenChange}>
  <Dialog.Content class="max-h-[90vh] overflow-y-auto sm:max-w-lg">
    <Dialog.Header>
      <Dialog.Title>
        {editingId ? $t('timetable.form.edit_title') : $t('timetable.form.create_title')}
      </Dialog.Title>
      <Dialog.Description>{$t('timetable.form.description')}</Dialog.Description>
    </Dialog.Header>

    <div class="space-y-4">
      <div class="space-y-2">
        <p class="text-sm font-medium">{$t('timetable.form.class')}</p>
        <Select.Root type="single" bind:value={draft.cohortId}>
          <Select.Trigger class="w-full">
            {classes.find((klass) => klass.id === draft.cohortId)?.name ?? $t('timetable.form.pick_class')}
          </Select.Trigger>
          <Select.Content>
            {#each classes as klass (klass.id)}
              <Select.Item value={klass.id}>{klass.name}</Select.Item>
            {/each}
          </Select.Content>
        </Select.Root>
      </div>

      <div class="space-y-2">
        <p class="text-sm font-medium">{$t('timetable.form.subject')}</p>
        <Select.Root type="single" bind:value={draft.subjectId}>
          <Select.Trigger class="w-full">
            {subjectById.get(draft.subjectId)?.name ?? $t('timetable.form.pick_subject')}
          </Select.Trigger>
          <Select.Content>
            {#each subjects as subject (subject.id)}
              <Select.Item value={subject.id}>{subject.name}</Select.Item>
            {/each}
          </Select.Content>
        </Select.Root>
      </div>

      <div class="space-y-2">
        <p class="text-sm font-medium">{$t('timetable.form.teacher')}</p>
        <Select.Root type="single" bind:value={draft.teacherProfileId}>
          <Select.Trigger class="w-full">
            {teachingTeam.find((member) => member.profileId === draft.teacherProfileId)?.name ??
              $t('timetable.form.no_teacher')}
          </Select.Trigger>
          <Select.Content>
            <Select.Item value={NO_TEACHER}>{$t('timetable.form.no_teacher')}</Select.Item>
            {#each teachingTeam as member (member.profileId)}
              <Select.Item value={member.profileId}>{member.name || member.email}</Select.Item>
            {/each}
          </Select.Content>
        </Select.Root>
        <p class="ui:text-muted-foreground text-sm">{$t('timetable.form.teacher_help')}</p>
      </div>

      <InputField label={$t('timetable.form.room')} bind:value={draft.room} />

      <div class="grid grid-cols-2 gap-4">
        <InputField label={$t('timetable.form.starts_at')} type="datetime-local" bind:value={draft.startsAt} />
        <InputField label={$t('timetable.form.ends_at')} type="datetime-local" bind:value={draft.endsAt} />
      </div>
    </div>

    <Dialog.Footer>
      {#if editingId}
        <Button variant="secondary" loading={timetableApi.isLoading} onclick={removeSeance}>
          {$t('timetable.actions.delete')}
        </Button>
      {/if}
      <Button variant="secondary" onclick={() => handleFormOpenChange(false)}>{$t('scolarite.actions.cancel')}</Button>
      <Button disabled={!canSave} loading={timetableApi.isLoading} onclick={save}>
        {$t('scolarite.actions.save')}
      </Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>

<Dialog.Root open={isDuplicateOpen} onOpenChange={(isOpen) => (isDuplicateOpen = isOpen)}>
  <Dialog.Content class="sm:max-w-md">
    <Dialog.Header>
      <Dialog.Title>{$t('timetable.duplicate.title')}</Dialog.Title>
      <Dialog.Description>
        {$t('timetable.duplicate.description', { class: classLabel, date: weekLabel })}
      </Dialog.Description>
    </Dialog.Header>

    <InputField label={$t('timetable.duplicate.until')} type="date" bind:value={duplicateUntil} />
    <p class="ui:text-muted-foreground text-sm">{$t('timetable.duplicate.help')}</p>

    <Dialog.Footer>
      <Button variant="secondary" onclick={() => (isDuplicateOpen = false)}>{$t('scolarite.actions.cancel')}</Button>
      <Button disabled={!canDuplicate} loading={timetableApi.isLoading} onclick={duplicate}>
        {$t('timetable.actions.duplicate_week')}
      </Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
