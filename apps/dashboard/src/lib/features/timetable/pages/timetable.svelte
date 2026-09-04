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

  // ── One dialog for both gestures ──────────────────────────────────
  //
  // A séance is « un jour, de telle heure à telle heure » — one date and two
  // times, never two full moments: two `datetime-local` fields let somebody ask
  // for a class running from the 2nd to the 20th, which is not a séance.
  //
  // Recurrence lives here too, as a checkbox. The natural gesture is to draw on
  // the calendar; if the repeat had to be found under another button, every slot
  // drawn that way would be a singleton — which is exactly what happened.
  let isSeanceOpen = $state(false);
  let editing = $state<SeanceItem | null>(null);
  let editingRule = $state<SeanceRuleItem | null>(null);

  const draft = $state({
    cohortId: '',
    subjectId: '',
    teacherProfileId: NO_TEACHER,
    room: '',
    date: '',
    startsAtLocal: '08:00',
    endsAtLocal: '10:00',
    repeats: false,
    byDay: [] as string[],
    interval: 1,
    until: ''
  });

  const canSaveSeance = $derived(
    draft.cohortId !== '' &&
      draft.subjectId !== '' &&
      draft.date !== '' &&
      draft.startsAtLocal < draft.endsAtLocal &&
      (!draft.repeats || draft.byDay.length > 0)
  );

  /** `HH:MM` of a moment, read on the browser's own clock. */
  function timeOf(moment: Date): string {
    return toLocalDateTime(moment).slice(11, 16);
  }

  /** The weekday code of a wall-clock day — the repeat opens on the day drawn. */
  function dayCodeOf(date: string): string {
    const [year, month, day] = date.split('-').map((part) => Number.parseInt(part, 10));

    return WEEK_DAYS[(new Date(year, month - 1, day).getDay() + 6) % 7] ?? 'MO';
  }

  function openSeance(date: string, startsAtLocal: string, endsAtLocal: string) {
    if (!canWrite) return;

    timetableApi.reset();
    editing = null;
    editingRule = null;
    draft.cohortId = cohortId || (classes[0]?.id ?? '');
    draft.subjectId = subjects[0]?.id ?? '';
    draft.teacherProfileId = NO_TEACHER;
    draft.room = '';
    draft.date = date;
    draft.startsAtLocal = startsAtLocal;
    draft.endsAtLocal = endsAtLocal;
    draft.repeats = false;
    draft.byDay = [dayCodeOf(date)];
    draft.interval = 1;
    draft.until = '';
    isSeanceOpen = true;
  }

  function openExisting(seanceId: string) {
    const seance = seances.find((row) => row.id === seanceId);
    if (!seance || !canWrite) return;

    timetableApi.reset();
    editing = seance;
    editingRule = null;
    draft.cohortId = seance.cohortId;
    draft.subjectId = seance.subjectId;
    draft.teacherProfileId = seance.teacherProfileId ?? NO_TEACHER;
    draft.room = seance.room ?? '';
    draft.date = seance.startsLocal.slice(0, 10);
    draft.startsAtLocal = seance.startsLocal.slice(11, 16);
    draft.endsAtLocal = seance.endsLocal.slice(11, 16);
    draft.repeats = false;
    draft.byDay = [];
    isSeanceOpen = true;
  }

  function openExistingRule(rule: SeanceRuleItem) {
    timetableApi.reset();
    editing = null;
    editingRule = rule;
    draft.cohortId = rule.cohortId;
    draft.subjectId = rule.subjectId;
    draft.teacherProfileId = rule.teacherProfileId ?? NO_TEACHER;
    draft.room = rule.room ?? '';
    draft.date = rule.startsOn;
    draft.startsAtLocal = rule.startsAtLocal;
    draft.endsAtLocal = rule.endsAtLocal;
    draft.repeats = true;
    draft.byDay = rruleByDay(rule.rrule);
    draft.interval = rruleInterval(rule.rrule);
    draft.until = rruleUntil(rule.rrule);
    isSeanceOpen = true;
  }

  function handleSeanceOpenChange(isOpen: boolean) {
    isSeanceOpen = isOpen;

    if (!isOpen) {
      editing = null;
      editingRule = null;
    }
  }

  function toggleDay(day: string, checked: boolean) {
    draft.byDay = checked ? [...draft.byDay, day] : draft.byDay.filter((code) => code !== day);
  }

  function commonFields() {
    return {
      cohortId: draft.cohortId,
      subjectId: draft.subjectId,
      teacherProfileId: draft.teacherProfileId === NO_TEACHER ? null : draft.teacherProfileId,
      room: draft.room.trim() === '' ? null : draft.room.trim()
    };
  }

  async function saveSeance() {
    if (!canSaveSeance) return;

    // Repeating turns the same form into a rule: one gesture, two outcomes, and
    // the outcome is what the checkbox says rather than which button was pressed.
    if (draft.repeats) {
      const payload = {
        ...commonFields(),
        startsOn: draft.date,
        startsAtLocal: draft.startsAtLocal,
        endsAtLocal: draft.endsAtLocal,
        rrule: draftToRrule({
          ...commonFields(),
          teacherProfileId: draft.teacherProfileId,
          room: draft.room,
          startsOn: draft.date,
          startsAtLocal: draft.startsAtLocal,
          endsAtLocal: draft.endsAtLocal,
          byDay: draft.byDay,
          interval: draft.interval,
          until: draft.until
        })
      };

      const saved = editingRule
        ? await timetableApi.updateRule(editingRule.id, payload)
        : (await timetableApi.createRule(payload)) > 0;

      if (saved) {
        handleSeanceOpenChange(false);
        await timetableApi.listRules(cohortId || undefined);
        await reload();
      }

      return;
    }

    const payload = {
      ...commonFields(),
      startsLocal: `${draft.date}T${draft.startsAtLocal}`,
      endsLocal: `${draft.date}T${draft.endsAtLocal}`
    };

    const saved = editing ? await timetableApi.update(editing.id, payload) : await timetableApi.create(payload);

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
        <Button onclick={() => openSeance(weekOf, '08:00', '10:00')}>{$t('timetable.actions.new_seance')}</Button>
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
                  select: (info) => openSeance(toLocalDate(info.start), timeOf(info.start), timeOf(info.end)),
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
      <Dialog.Title>
        {#if editingRule}
          {$t('timetable.rules.edit_title')}
        {:else if editing}
          {$t('timetable.form.edit_title')}
        {:else}
          {$t('timetable.form.create_title')}
        {/if}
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
      </div>

      <InputField label={$t('timetable.form.room')} bind:value={draft.room} />

      <!-- A day and two times: a séance runs from an hour to an hour, on a day.
           Two full moments would let somebody ask for a class spanning three
           weeks, which the form should not be able to express. -->
      <div class="grid grid-cols-3 gap-4">
        <InputField label={$t('timetable.form.date')} type="date" bind:value={draft.date} />
        <InputField label={$t('timetable.form.starts_at')} type="time" bind:value={draft.startsAtLocal} />
        <InputField label={$t('timetable.form.ends_at')} type="time" bind:value={draft.endsAtLocal} />
      </div>

      {#if editing?.ruleId}
        <p class="ui:text-muted-foreground text-sm">{$t('timetable.form.from_a_rule')}</p>
      {/if}

      {#if !editing}
        <!-- Recurrence lives in the same form as the séance: a timetable is
             recurrent by nature, and hiding the repeat behind another button
             makes every slot drawn on the calendar a singleton. -->
        <div class="space-y-3 rounded-md border p-3">
          <label class="flex items-center gap-2 text-sm font-medium">
            <Checkbox checked={draft.repeats} onCheckedChange={(checked) => (draft.repeats = checked === true)} />
            {$t('timetable.form.repeat')}
          </label>

          {#if draft.repeats}
            <div class="space-y-3">
              <div class="flex flex-wrap gap-3">
                {#each WEEK_DAYS as day (day)}
                  <label class="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={draft.byDay.includes(day)}
                      onCheckedChange={(checked) => toggleDay(day, checked === true)}
                    />
                    {weekDayLabel(day)}
                  </label>
                {/each}
              </div>

              <div class="grid grid-cols-2 gap-4">
                <InputField
                  label={$t('timetable.form.interval')}
                  type="number"
                  min="1"
                  max="8"
                  bind:value={draft.interval}
                />
                <InputField label={$t('timetable.rules.until_field')} type="date" bind:value={draft.until} />
              </div>

              <p class="ui:text-muted-foreground text-sm">{$t('timetable.rules.materialise_help')}</p>
            </div>
          {/if}
        </div>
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
