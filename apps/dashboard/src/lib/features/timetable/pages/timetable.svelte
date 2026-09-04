<script lang="ts">
  import { Badge } from '@cio/ui/base/badge';
  import { Button } from '@cio/ui/base/button';
  import { Checkbox } from '@cio/ui/base/checkbox';
  import * as Dialog from '@cio/ui/base/dialog';
  import * as Page from '@cio/ui/base/page';
  import * as Select from '@cio/ui/base/select';
  import { InputField } from '@cio/ui/custom/input-field';

  import { browser } from '$app/environment';
  import { untrack } from 'svelte';

  import { timetableApi } from '$features/timetable/api';
  import type { SeanceItem, SeanceRuleDraft, SeanceRuleItem } from '$features/timetable/utils/types';
  import {
    WEEK_DAYS,
    addDays,
    draftToRrule,
    mondayOf,
    rruleByDay,
    rruleInterval,
    rruleUntil,
    toLocalDate,
    toLocalDateTime,
    weekDayLabel,
    windowAround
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

  let cohortId = $state(ALL_CLASSES);
  let onlyMine = $state(false);
  /** The Monday the calendar is showing, as wall-clock text. */
  let weekOf = $state(mondayOf(new Date()));

  const seances = $derived(timetableApi.seances);
  const classLabel = $derived(classes.find((klass) => klass.id === cohortId)?.name ?? '');
  const subjectById = $derived(new Map(subjects.map((subject) => [subject.id, subject])));

  untrack(() => {
    timetableApi.seances = initialSeances;
  });

  /**
   * The calendar's own runtime is loaded in the browser only.
   *
   * Not a workaround for a broken package — it is a Svelte 5 component compiled
   * with our runtime — but a timetable is drawn, not read by a crawler, and
   * keeping it out of the server graph costs nothing.
   */
  async function loadCalendar() {
    if (typeof window === 'undefined') throw new Error('browser-only');

    // The stylesheet travels with the runtime, in the same browser-only import:
    // loading it at module scope would put it in the server graph for a screen
    // no crawler reads.
    const [module] = await Promise.all([import('@event-calendar/core'), import('@event-calendar/core/index.css')]);

    return module;
  }

  /** What the calendar draws. Wall-clock text goes in unchanged — the block is at 8 h because it says 8 h. */
  const events = $derived(
    seances.map((seance) => ({
      id: seance.id,
      start: seance.startsLocal,
      end: seance.endsLocal,
      title: `${subjectById.get(seance.subjectId)?.shortName ?? seance.subjectShortName} · ${seance.cohortName}${seance.room ? ` · ${seance.room}` : ''}${seance.teacherName ? `\n${seance.teacherName}` : ''}`,
      editable: canWrite,
      backgroundColor: seance.isDetached ? '#7c3aed' : undefined
    }))
  );

  async function reload() {
    const window_ = windowAround(weekOf);

    await timetableApi.list({
      ...window_,
      ...(cohortId ? { cohortId } : {}),
      ...(onlyMine ? { teacherProfileId: viewerProfileId } : {})
    });
  }

  async function handleClassChange(value: string) {
    cohortId = value;
    await reload();
    if (canWrite) await timetableApi.listRules(cohortId || undefined);
  }

  async function handleOnlyMineChange(checked: boolean) {
    onlyMine = checked;
    await reload();
  }

  /** The calendar moved to another week: fetch a window around it rather than per view. */
  async function handleDatesSet(info: { start: Date }) {
    const monday = mondayOf(info.start);
    if (monday === weekOf) return;

    weekOf = monday;
    await reload();
  }

  // ── One séance ────────────────────────────────────────────────────
  let isSeanceOpen = $state(false);
  let editing = $state<SeanceItem | null>(null);

  const draft = $state({
    cohortId: '',
    subjectId: '',
    teacherProfileId: NO_TEACHER,
    room: '',
    startsLocal: '',
    endsLocal: ''
  });

  const canSaveSeance = $derived(
    draft.cohortId !== '' && draft.subjectId !== '' && draft.startsLocal !== '' && draft.endsLocal !== ''
  );

  function openSeance(startsLocal: string, endsLocal: string) {
    if (!canWrite) return;

    timetableApi.reset();
    editing = null;
    draft.cohortId = cohortId || (classes[0]?.id ?? '');
    draft.subjectId = subjects[0]?.id ?? '';
    draft.teacherProfileId = NO_TEACHER;
    draft.room = '';
    draft.startsLocal = startsLocal;
    draft.endsLocal = endsLocal;
    isSeanceOpen = true;
  }

  function openExisting(seanceId: string) {
    const seance = seances.find((row) => row.id === seanceId);
    if (!seance || !canWrite) return;

    timetableApi.reset();
    editing = seance;
    draft.cohortId = seance.cohortId;
    draft.subjectId = seance.subjectId;
    draft.teacherProfileId = seance.teacherProfileId ?? NO_TEACHER;
    draft.room = seance.room ?? '';
    draft.startsLocal = seance.startsLocal.slice(0, 16);
    draft.endsLocal = seance.endsLocal.slice(0, 16);
    isSeanceOpen = true;
  }

  function handleSeanceOpenChange(isOpen: boolean) {
    isSeanceOpen = isOpen;
    if (!isOpen) editing = null;
  }

  function toPayload() {
    return {
      cohortId: draft.cohortId,
      subjectId: draft.subjectId,
      teacherProfileId: draft.teacherProfileId === NO_TEACHER ? null : draft.teacherProfileId,
      room: draft.room.trim() === '' ? null : draft.room.trim(),
      startsLocal: draft.startsLocal,
      endsLocal: draft.endsLocal
    };
  }

  async function saveSeance() {
    if (!canSaveSeance) return;

    const saved = editing ? await timetableApi.update(editing.id, toPayload()) : await timetableApi.create(toPayload());

    if (saved) {
      handleSeanceOpenChange(false);
      await reload();
    }
  }

  /** Dragging or resizing a block writes it straight away — that is the point of a calendar. */
  async function moveSeance(seanceId: string, start: Date, end: Date) {
    const seance = seances.find((row) => row.id === seanceId);
    if (!seance) return;

    await timetableApi.update(seanceId, {
      cohortId: seance.cohortId,
      subjectId: seance.subjectId,
      teacherProfileId: seance.teacherProfileId,
      room: seance.room,
      startsLocal: toLocalDateTime(start),
      endsLocal: toLocalDateTime(end)
    });

    await reload();
  }

  // ── Cancelling: this one, or the series ───────────────────────────
  let toCancel = $state<SeanceItem | null>(null);

  async function cancel(scope: 'this' | 'series') {
    if (!toCancel) return;

    const removed = await timetableApi.remove(toCancel.id, scope);
    if (removed) {
      toCancel = null;
      handleSeanceOpenChange(false);
      await reload();
    }
  }

  // ── The recurring slot ────────────────────────────────────────────
  let isRuleOpen = $state(false);
  let editingRule = $state<SeanceRuleItem | null>(null);

  const ruleDraft = $state<SeanceRuleDraft>({
    cohortId: '',
    subjectId: '',
    teacherProfileId: NO_TEACHER,
    room: '',
    startsOn: toLocalDate(new Date()),
    startsAtLocal: '08:00',
    endsAtLocal: '10:00',
    byDay: ['MO'],
    interval: 1,
    until: ''
  });

  const canSaveRule = $derived(
    ruleDraft.cohortId !== '' && ruleDraft.subjectId !== '' && ruleDraft.byDay.length > 0 && ruleDraft.startsOn !== ''
  );

  function openRule() {
    timetableApi.reset();
    editingRule = null;
    ruleDraft.cohortId = cohortId || (classes[0]?.id ?? '');
    ruleDraft.subjectId = subjects[0]?.id ?? '';
    ruleDraft.teacherProfileId = NO_TEACHER;
    ruleDraft.room = '';
    ruleDraft.startsOn = weekOf;
    ruleDraft.startsAtLocal = '08:00';
    ruleDraft.endsAtLocal = '10:00';
    ruleDraft.byDay = ['MO'];
    ruleDraft.interval = 1;
    ruleDraft.until = '';
    isRuleOpen = true;
  }

  function openExistingRule(rule: SeanceRuleItem) {
    timetableApi.reset();
    editingRule = rule;
    ruleDraft.cohortId = rule.cohortId;
    ruleDraft.subjectId = rule.subjectId;
    ruleDraft.teacherProfileId = rule.teacherProfileId ?? NO_TEACHER;
    ruleDraft.room = rule.room ?? '';
    ruleDraft.startsOn = rule.startsOn;
    ruleDraft.startsAtLocal = rule.startsAtLocal;
    ruleDraft.endsAtLocal = rule.endsAtLocal;
    ruleDraft.byDay = rruleByDay(rule.rrule);
    ruleDraft.interval = rruleInterval(rule.rrule);
    ruleDraft.until = rruleUntil(rule.rrule);
    isRuleOpen = true;
  }

  function toggleDay(day: string, checked: boolean) {
    ruleDraft.byDay = checked ? [...ruleDraft.byDay, day] : ruleDraft.byDay.filter((code) => code !== day);
  }

  async function saveRule() {
    if (!canSaveRule) return;

    const payload = {
      cohortId: ruleDraft.cohortId,
      subjectId: ruleDraft.subjectId,
      teacherProfileId: ruleDraft.teacherProfileId === NO_TEACHER ? null : ruleDraft.teacherProfileId,
      room: ruleDraft.room.trim() === '' ? null : ruleDraft.room.trim(),
      startsOn: ruleDraft.startsOn,
      startsAtLocal: ruleDraft.startsAtLocal,
      endsAtLocal: ruleDraft.endsAtLocal,
      rrule: draftToRrule(ruleDraft)
    };

    const saved = editingRule
      ? await timetableApi.updateRule(editingRule.id, payload)
      : (await timetableApi.createRule(payload)) > 0;

    if (saved) {
      isRuleOpen = false;
      editingRule = null;
      await timetableApi.listRules(cohortId || undefined);
      await reload();
    }
  }

  async function removeRule(rule: SeanceRuleItem) {
    const removed = await timetableApi.removeRule(rule.id);
    if (removed) {
      await timetableApi.listRules(cohortId || undefined);
      await reload();
    }
  }

  untrack(() => {
    if (canWrite) void timetableApi.listRules();
  });
</script>

<Page.Root class="w-full">
  <Page.Header>
    <Page.HeaderContent>
      <Page.Title>{$t('timetable.heading')}</Page.Title>
      <Page.Subtitle>{$t('timetable.subtitle')}</Page.Subtitle>
    </Page.HeaderContent>
    <Page.Action>
      {#if canWrite}
        <Button onclick={openRule}>{$t('timetable.actions.new_rule')}</Button>
      {/if}
    </Page.Action>
  </Page.Header>

  <Page.Body>
    {#snippet child()}
      <div class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <Select.Root type="single" value={cohortId} onValueChange={handleClassChange}>
            <Select.Trigger class="w-56">{classLabel || $t('timetable.all_classes')}</Select.Trigger>
            <Select.Content>
              <Select.Item value={ALL_CLASSES}>{$t('timetable.all_classes')}</Select.Item>
              {#each classes as klass (klass.id)}
                <Select.Item value={klass.id}>{klass.name}</Select.Item>
              {/each}
            </Select.Content>
          </Select.Root>

          <!-- The teacher's view is the same calendar, filtered on him. -->
          <label class="flex items-center gap-2 text-sm">
            <Checkbox checked={onlyMine} onCheckedChange={(checked) => handleOnlyMineChange(checked === true)} />
            {$t('timetable.only_mine')}
          </label>
        </div>

        {#if classes.length === 0}
          <p class="ui:text-muted-foreground text-sm">{$t('timetable.no_class')}</p>
        {/if}

        {#if browser}
          {#await loadCalendar() then EventCalendar}
            <div class="rounded-md border p-2">
              <EventCalendar.Calendar
                plugins={[EventCalendar.TimeGrid, EventCalendar.Interaction]}
                options={{
                  view: 'timeGridWeek',
                  firstDay: 1,
                  hiddenDays: [0],
                  locale: 'fr',
                  slotMinTime: '08:00:00',
                  slotMaxTime: '20:00:00',
                  allDaySlot: false,
                  height: '70vh',
                  events,
                  editable: canWrite,
                  selectable: canWrite,
                  datesSet: handleDatesSet,
                  eventClick: (info) => openExisting(String(info.event.id)),
                  select: (info) => openSeance(toLocalDateTime(info.start), toLocalDateTime(info.end)),
                  eventDrop: (info) => moveSeance(String(info.event.id), info.event.start, info.event.end),
                  eventResize: (info) => moveSeance(String(info.event.id), info.event.start, info.event.end)
                }}
              />
            </div>
          {/await}
        {/if}

        {#if canWrite && timetableApi.rules.length > 0}
          <!-- The rules that produced what the calendar shows. A séance moved by
               hand is drawn apart, and no longer follows its rule. -->
          <section class="space-y-2">
            <h2 class="text-sm font-semibold">{$t('timetable.rules.heading')}</h2>
            <ul class="divide-y rounded-md border">
              {#each timetableApi.rules as rule (rule.id)}
                <li class="flex flex-wrap items-center justify-between gap-2 p-3">
                  <div class="min-w-0">
                    <p class="truncate text-sm font-medium">
                      {rule.subjectName} · {rule.cohortName}
                      {#if rule.room}
                        · {rule.room}
                      {/if}
                    </p>
                    <p class="ui:text-muted-foreground text-sm">
                      {rruleByDay(rule.rrule).map(weekDayLabel).join(', ')} · {rule.startsAtLocal}–{rule.endsAtLocal}
                      {#if rruleInterval(rule.rrule) > 1}
                        · {$t('timetable.rules.every_n_weeks', { n: rruleInterval(rule.rrule) })}
                      {/if}
                      {#if rruleUntil(rule.rrule)}
                        · {$t('timetable.rules.until', { date: rruleUntil(rule.rrule) })}
                      {/if}
                    </p>
                  </div>
                  <div class="flex items-center gap-2">
                    {#if rule.teacherName}
                      <Badge variant="secondary">{rule.teacherName}</Badge>
                    {/if}
                    <Button variant="secondary" size="sm" onclick={() => openExistingRule(rule)}>
                      {$t('scolarite.actions.edit')}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={timetableApi.isLoading}
                      onclick={() => removeRule(rule)}
                    >
                      {$t('scolarite.actions.delete')}
                    </Button>
                  </div>
                </li>
              {/each}
            </ul>
            <p class="ui:text-muted-foreground text-sm">{$t('timetable.rules.help')}</p>
          </section>
        {/if}
      </div>
    {/snippet}
  </Page.Body>
</Page.Root>

<Dialog.Root open={isSeanceOpen} onOpenChange={handleSeanceOpenChange}>
  <Dialog.Content class="max-h-[90vh] overflow-y-auto sm:max-w-lg">
    <Dialog.Header>
      <Dialog.Title>{editing ? $t('timetable.form.edit_title') : $t('timetable.form.create_title')}</Dialog.Title>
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
      </div>

      <InputField label={$t('timetable.form.room')} bind:value={draft.room} />

      <div class="grid grid-cols-2 gap-4">
        <InputField label={$t('timetable.form.starts_at')} type="datetime-local" bind:value={draft.startsLocal} />
        <InputField label={$t('timetable.form.ends_at')} type="datetime-local" bind:value={draft.endsLocal} />
      </div>

      {#if editing?.ruleId}
        <p class="ui:text-muted-foreground text-sm">{$t('timetable.form.from_a_rule')}</p>
      {/if}
    </div>

    <Dialog.Footer>
      {#if editing}
        <Button variant="secondary" onclick={() => (toCancel = editing)}>{$t('timetable.actions.cancel_seance')}</Button
        >
      {/if}
      <Button variant="secondary" onclick={() => handleSeanceOpenChange(false)}>{$t('scolarite.actions.cancel')}</Button
      >
      <Button disabled={!canSaveSeance} loading={timetableApi.isLoading} onclick={saveSeance}>
        {$t('scolarite.actions.save')}
      </Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>

<!-- The only question recurrence adds to the interface, and it is never guessed. -->
<Dialog.Root open={toCancel !== null} onOpenChange={(isOpen) => !isOpen && (toCancel = null)}>
  <Dialog.Content class="sm:max-w-md">
    <Dialog.Header>
      <Dialog.Title>{$t('timetable.cancel.title')}</Dialog.Title>
      <Dialog.Description>
        {toCancel?.ruleId ? $t('timetable.cancel.description_series') : $t('timetable.cancel.description_single')}
      </Dialog.Description>
    </Dialog.Header>
    <Dialog.Footer>
      <Button variant="secondary" onclick={() => (toCancel = null)}>{$t('scolarite.actions.cancel')}</Button>
      {#if toCancel?.ruleId}
        <Button variant="secondary" loading={timetableApi.isLoading} onclick={() => cancel('series')}>
          {$t('timetable.cancel.series')}
        </Button>
      {/if}
      <Button loading={timetableApi.isLoading} onclick={() => cancel('this')}>{$t('timetable.cancel.this_one')}</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>

<Dialog.Root open={isRuleOpen} onOpenChange={(isOpen) => (isRuleOpen = isOpen)}>
  <Dialog.Content class="max-h-[90vh] overflow-y-auto sm:max-w-lg">
    <Dialog.Header>
      <Dialog.Title>{editingRule ? $t('timetable.rules.edit_title') : $t('timetable.rules.create_title')}</Dialog.Title>
      <Dialog.Description>{$t('timetable.rules.description')}</Dialog.Description>
    </Dialog.Header>

    <div class="space-y-4">
      <div class="space-y-2">
        <p class="text-sm font-medium">{$t('timetable.form.class')}</p>
        <Select.Root type="single" bind:value={ruleDraft.cohortId}>
          <Select.Trigger class="w-full">
            {classes.find((klass) => klass.id === ruleDraft.cohortId)?.name ?? $t('timetable.form.pick_class')}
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
        <Select.Root type="single" bind:value={ruleDraft.subjectId}>
          <Select.Trigger class="w-full">
            {subjectById.get(ruleDraft.subjectId)?.name ?? $t('timetable.form.pick_subject')}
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
        <Select.Root type="single" bind:value={ruleDraft.teacherProfileId}>
          <Select.Trigger class="w-full">
            {teachingTeam.find((member) => member.profileId === ruleDraft.teacherProfileId)?.name ??
              $t('timetable.form.no_teacher')}
          </Select.Trigger>
          <Select.Content>
            <Select.Item value={NO_TEACHER}>{$t('timetable.form.no_teacher')}</Select.Item>
            {#each teachingTeam as member (member.profileId)}
              <Select.Item value={member.profileId}>{member.name || member.email}</Select.Item>
            {/each}
          </Select.Content>
        </Select.Root>
      </div>

      <div class="space-y-2">
        <p class="text-sm font-medium">{$t('timetable.rules.days')}</p>
        <div class="flex flex-wrap gap-3">
          {#each WEEK_DAYS as day (day)}
            <label class="flex items-center gap-2 text-sm">
              <Checkbox
                checked={ruleDraft.byDay.includes(day)}
                onCheckedChange={(checked) => toggleDay(day, checked === true)}
              />
              {weekDayLabel(day)}
            </label>
          {/each}
        </div>
      </div>

      <div class="grid grid-cols-2 gap-4">
        <InputField label={$t('timetable.form.starts_at')} type="time" bind:value={ruleDraft.startsAtLocal} />
        <InputField label={$t('timetable.form.ends_at')} type="time" bind:value={ruleDraft.endsAtLocal} />
      </div>

      <div class="grid grid-cols-2 gap-4">
        <InputField label={$t('timetable.rules.starts_on')} type="date" bind:value={ruleDraft.startsOn} />
        <InputField label={$t('timetable.rules.until_field')} type="date" bind:value={ruleDraft.until} />
      </div>

      <InputField label={$t('timetable.form.room')} bind:value={ruleDraft.room} />

      <p class="ui:text-muted-foreground text-sm">{$t('timetable.rules.materialise_help')}</p>
    </div>

    <Dialog.Footer>
      <Button variant="secondary" onclick={() => (isRuleOpen = false)}>{$t('scolarite.actions.cancel')}</Button>
      <Button disabled={!canSaveRule} loading={timetableApi.isLoading} onclick={saveRule}>
        {$t('scolarite.actions.save')}
      </Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
