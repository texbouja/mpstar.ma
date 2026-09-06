<script lang="ts">
  import { Badge } from '@cio/ui/base/badge';
  import { Button } from '@cio/ui/base/button';
  import { Checkbox } from '@cio/ui/base/checkbox';
  import * as Dialog from '@cio/ui/base/dialog';
  import * as Page from '@cio/ui/base/page';
  import * as Select from '@cio/ui/base/select';
  import { IconButton } from '@cio/ui/custom/icon-button';
  import { Input } from '@cio/ui/base/input';
  import PlusIcon from '@lucide/svelte/icons/plus';
  import XIcon from '@lucide/svelte/icons/x';

  import { browser } from '$app/environment';
  import { untrack } from 'svelte';
  import { currentOrg } from '$lib/utils/store/org';

  import { timetableApi } from '$features/timetable/api';
  import SeanceAttachments from '../components/seance-attachments.svelte';
  import type { TSeanceType } from '@cio/utils/validation/timetable';
  import type { SeanceItem, SeanceRuleItem } from '$features/timetable/utils/types';
  import {
    WEEK_DAYS,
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
  import { snackbar } from '$features/ui/snackbar/store';
  import { t } from '$lib/utils/functions/translations';

  interface Props {
    initialSeances: SeanceItem[];
    /** The classes this reader may draw a timetable on — his own for a teacher. */
    classes: { id: string; name: string; niveau: string }[];
    subjects: SubjectItem[];
    /** Empty for whoever cannot write: the picker is theirs alone. */
    teachingTeam: { profileId: string; name: string; email: string | null; subjectIds: string[] }[];
    /** `timetable:write` — laying the timetable down is the scolarité's gesture. */
    canWrite: boolean;
    viewerProfileId: string;
    /** Ce que chaque enseignant tient — la fiche du membre, dont la grille se sert. */
    teacherClasses: { profileId: string; cohortId: string; subjectId: string }[];
  }

  let { initialSeances, classes, subjects, teachingTeam, canWrite, viewerProfileId, teacherClasses }: Props = $props();

  const NO_TEACHER = '';
  /**
   * « Classe entière ».
   *
   * Une chaîne vide plutôt qu'un `null` : un `Select` ne sait pas porter `null`,
   * et c'est au moment d'envoyer que la valeur redevient `null` — pas dans le
   * brouillon, où elle serait à convertir à chaque lecture.
   */
  const NO_GROUP = '';
  /** Les quatre natures d'heure, dans l'ordre où elles se présentent à l'esprit. */
  const SEANCE_TYPES: TSeanceType[] = ['cours', 'tp', 'tipe', 'preparation', 'etude', 'ds', 'atelier'];
  /**
   * Les natures d'heure qui ne sont la matière de personne.
   *
   * Une étude n'a pas de professeur, un DS porte une matière mais c'est
   * l'évaluation qui la dit, pas l'heure. Le champ disparaît plutôt que de
   * rester vide : un champ vide se lit comme un oubli.
   */
  const TYPES_WITHOUT_SUBJECT: TSeanceType[] = ['etude', 'ds', 'atelier', 'tipe'];
  /** Which grids are open. A display preference, never domain data — § 5bis.1. */
  const SHOWN_CLASSES_KEY = 'mpstar:timetable:classes';

  let shownClassIds = $state<string[]>([]);
  let onlyMine = $state(false);
  /** The Monday the calendar is showing, as wall-clock text. */
  let weekOf = $state(mondayOf(new Date()));

  const seances = $derived(timetableApi.seances);
  const subjectById = $derived(new Map(subjects.map((subject) => [subject.id, subject])));
  /** One grid per class, in the order the classes are listed. */
  const shownClasses = $derived(classes.filter((klass) => shownClassIds.includes(klass.id)));

  untrack(() => {
    timetableApi.seances = initialSeances;

    // The preference is read once, and a missing or unreadable one simply opens
    // the first class: nothing is lost if the browser forgot it.
    try {
      const stored = localStorage.getItem(SHOWN_CLASSES_KEY);
      const parsed = stored ? (JSON.parse(stored) as string[]) : [];
      const known = parsed.filter((id) => classes.some((klass) => klass.id === id));

      shownClassIds = known.length > 0 ? known : classes.slice(0, 1).map((klass) => klass.id);
    } catch {
      shownClassIds = classes.slice(0, 1).map((klass) => klass.id);
    }
  });

  function toggleClass(classId: string, checked: boolean) {
    shownClassIds = checked ? [...shownClassIds, classId] : shownClassIds.filter((id) => id !== classId);

    try {
      localStorage.setItem(SHOWN_CLASSES_KEY, JSON.stringify(shownClassIds));
    } catch {
      // A browser that refuses to remember is not a reason to refuse the click.
    }
  }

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
      cohortId: seance.cohortId,
      start: seance.startsLocal,
      end: seance.endsLocal,
      // Le groupe s'affiche juste après la matière : sur une grille où deux TP
      // se tiennent à la même heure, c'est lui qui les distingue au premier coup
      // d'oeil, avant la salle et avant le nom du professeur.
      // **Le professeur ne figure plus dans le bloc.** Il est fixé par la fiche
      // du membre, donc constant pour une classe et une matière : le répéter sur
      // chaque heure de la semaine volait la place de ce qui varie — la matière,
      // la salle, et le groupe quand un TP se dédouble. Il est rappelé une fois,
      // en légende au-dessus de la grille.
      // Sans matière — une étude, un DS, un atelier — le bloc porte la nature
      // de l'heure : « Étude » dit plus que rien du tout.
      title: `${
        seance.subjectId
          ? (subjectById.get(seance.subjectId)?.shortName ?? seance.subjectShortName ?? '')
          : t.get(`timetable.type.${seance.type ?? 'cours'}`)
      }${seance.groupName ? ` (${seance.groupName})` : ''}${seance.room ? ` · ${seance.room}` : ''}`,
      editable: canWrite,
      backgroundColor: seance.isDetached ? '#7c3aed' : undefined
    }))
  );

  /**
   * One request for the whole window, whatever the number of grids: each grid
   * filters what it draws. Asking per class would multiply round trips for a
   * payload the viewer is already entitled to in full.
   */
  async function reload() {
    await timetableApi.list({
      ...windowAround(weekOf),
      ...(onlyMine ? { teacherProfileId: viewerProfileId } : {})
    });
  }

  /**
   * Qui tient cette classe, matière par matière.
   *
   * Lue depuis les affectations — la fiche du membre fait foi — et non depuis
   * les séances affichées : la légende doit dire qui tient la classe, pas qui
   * se trouve avoir cours cette semaine-là.
   */
  function teachersOfClass(classId: string) {
    // Un enregistrement simple plutôt qu'une `Map` : il est reconstruit à chaque
    // appel, donc il n'a jamais besoin d'être réactif.
    const bySubject: Record<string, { subject: string; names: string[] }> = {};

    for (const row of teacherClasses.filter((entry) => entry.cohortId === classId)) {
      const known = bySubject[row.subjectId] ?? {
        subject: subjectById.get(row.subjectId)?.shortName ?? '—',
        names: []
      };
      const name = teachingTeam.find((member) => member.profileId === row.profileId)?.name;

      if (name) known.names.push(name);

      bySubject[row.subjectId] = known;
    }

    return Object.values(bySubject).filter((entry) => entry.names.length > 0);
  }

  /** The séances of one grid. */
  function eventsOf(classId: string) {
    return events.filter((event) => event.cohortId === classId);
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

  // ── One dialog, one shape ─────────────────────────────────────────
  //
  // The form says a **slot** and a **period**, in that order, because that is
  // how a timetable is dictated: « le lundi et le jeudi, 8 h–10 h, du 7
  // septembre au 30 juin ». A single séance is the degenerate case of the same
  // sentence — one day, and a period of one day.
  //
  // The earlier « répéter » checkbox moved the question instead of answering
  // it: drawing on the calendar produced singletons, and editing an existing
  // séance offered no recurrence at all.
  let isSeanceOpen = $state(false);
  let editing = $state<SeanceItem | null>(null);
  let editingRule = $state<SeanceRuleItem | null>(null);
  /**
   * Les groupes de la classe qu'on est en train d'éditer.
   *
   * Filtrés sur `draft.cohortId`, pas sur toute l'organisation : proposer le
   * trinôme d'une autre classe serait proposer une erreur que le serveur
   * refuserait ensuite.
   */
  const groupsOfDraftClass = $derived(
    // **Les groupes de colle n'entrent pas ici.** Ils tournent d'une semaine à
    // l'autre, donc aucune séance ne peut en nommer un ; ce qui se fixe pour une
    // colle, c'est le colleur, et cela relève du colloscope. Seuls les groupes
    // de TP, qui eux sont stables, sont proposés.
    timetableApi.groups.filter((group) => group.cohortId === draft.cohortId && group.kind === 'TP')
  );

  /**
   * Les professeurs de la matière choisie.
   *
   * Sur une séance de mathématiques, proposer les trente-trois enseignants du
   * centre revient à demander de chercher. Ceux dont la discipline n'est pas
   * renseignée restent proposés : l'absence d'information ne doit pas faire
   * disparaître quelqu'un de la liste.
   */
  /** Ceux que leur fiche déclare tenir cette matière dans cette classe. */
  const holdersOfDraftSlot = $derived(
    draft.cohortId === '' || draft.subjectId === ''
      ? []
      : teacherClasses
          .filter((row) => row.cohortId === draft.cohortId && row.subjectId === draft.subjectId)
          .map((row) => row.profileId)
  );

  const teachersForSubject = $derived.by(() => {
    if (draft.subjectId === '') return teachingTeam;

    const ofSubject = teachingTeam.filter(
      (member) => member.subjectIds.length === 0 || member.subjectIds.includes(draft.subjectId)
    );

    // **La fiche du membre fait foi.** Quand quelqu'un est déclaré tenir cette
    // matière dans cette classe, ce sont ceux-là qu'on propose : l'emploi du
    // temps se conforme aux affectations au lieu de les redemander séance par
    // séance.
    //
    // Personne d'affecté ? La liste par matière reste, plutôt que de se vider.
    // Un écran qui ne propose plus rien est un écran où l'on ne peut plus
    // travailler, et les affectations se remplissent au fil de l'année.
    return holdersOfDraftSlot.length > 0
      ? ofSubject.filter((member) => holdersOfDraftSlot.includes(member.profileId))
      : ofSubject;
  });

  /** The slot an opened occurrence belongs to — what makes « toute la série » possible. */
  const ruleOfEditing = $derived(
    editing?.ruleId ? (timetableApi.rules.find((rule) => rule.id === editing?.ruleId) ?? null) : null
  );

  const draft = $state({
    /** Ce que l'heure est : `cours`, `tp`, `tipe` ou `preparation`. */
    type: 'cours' as TSeanceType,
    cohortId: '',
    /** `NO_GROUP` pour la classe entière — le cas courant. */
    groupId: NO_GROUP,
    subjectId: '',
    /** Ceux qui assurent l'heure : un d'ordinaire, deux pour un TIPE. */
    teacherProfileIds: [] as string[],
    room: '',
    /** The slot: which days, and between which hours. */
    byDay: [] as string[],
    startsAtLocal: '08:00',
    endsAtLocal: '10:00',
    /** The period: from when to when. An empty end means the slot runs once, on `from`. */
    from: '',
    until: ''
  });

  /**
   * Whether this form is describing a recurring slot.
   *
   * The end date decides, and nothing else: a period that closes on its opening
   * day is one séance; a longer one repeats on the days ticked. No checkbox is
   * asked for, because the two dates already say it.
   */
  const isRecurring = $derived(draft.until !== '' && draft.until > draft.from);

  const canSaveSeance = $derived(
    draft.cohortId !== '' &&
      (draft.subjectId !== '' || TYPES_WITHOUT_SUBJECT.includes(draft.type)) &&
      draft.from !== '' &&
      draft.byDay.length > 0 &&
      draft.startsAtLocal < draft.endsAtLocal &&
      (draft.until === '' || draft.until >= draft.from)
  );

  /** `HH:MM` of a moment, read on the browser's own clock. */
  function timeOf(moment: Date): string {
    return toLocalDateTime(moment).slice(11, 16);
  }

  /** The weekday code of a wall-clock day — the slot opens on the day drawn. */
  function dayCodeOf(date: string): string {
    const [year, month, day] = date.split('-').map((part) => Number.parseInt(part, 10));

    return WEEK_DAYS[(new Date(year, month - 1, day).getDay() + 6) % 7] ?? 'MO';
  }

  function openSeance(classId: string, date: string, startsAtLocal: string, endsAtLocal: string) {
    // Rien n'est encore écrit : il n'y a pas de séance à laquelle attacher.
    timetableApi.attachments = [];
    if (!canWrite) return;

    timetableApi.reset();
    editing = null;
    editingRule = null;
    // The grid drawn on says the class; the form does not ask it a second time.
    draft.type = 'cours';
    draft.cohortId = classId;
    draft.groupId = NO_GROUP;
    // La matière d'abord, puis le professeur qui la tient : l'ordre compte, la
    // seconde se déduit de la première.
    draft.subjectId = subjects[0]?.id ?? '';
    draft.teacherProfileIds = [...holdersOfDraftSlot];
    draft.room = '';
    draft.byDay = [dayCodeOf(date)];
    draft.startsAtLocal = startsAtLocal;
    draft.endsAtLocal = endsAtLocal;
    draft.from = date;
    draft.until = '';
    isSeanceOpen = true;
  }

  /**
   * Opens one séance.
   *
   * A standalone séance can be given an end date here, and becomes a slot: the
   * rule is written and the single line it replaces is removed. One that already
   * comes from a slot is edited as the occurrence it is — the slot itself is
   * opened from the list below the calendar.
   */
  async function openExisting(seanceId: string) {
    const seance = seances.find((row) => row.id === seanceId);
    if (!seance || !canWrite) return;

    timetableApi.reset();

    // An occurrence is opened with its slot in hand, so every field can be
    // edited — including the days and the period. Forgetting a room at creation
    // must not cost a deletion and a fresh start.
    if (seance.ruleId && !timetableApi.rules.some((rule) => rule.id === seance.ruleId)) {
      await timetableApi.listRules();
    }

    editing = seance;
    editingRule = null;

    // Ce qui est déposé sur cette séance-là. Vidé d'abord : la modale est
    // partagée, et laisser la liste de la séance précédente le temps de la
    // requête ferait croire un instant que le sujet est ici.
    timetableApi.attachments = [];
    void timetableApi.listAttachments(seance.id);

    const rule = seance.ruleId ? timetableApi.rules.find((row) => row.id === seance.ruleId) : undefined;

    draft.type = (seance.type ?? 'cours') as TSeanceType;
    draft.cohortId = seance.cohortId;
    draft.groupId = seance.groupId ?? NO_GROUP;
    draft.subjectId = seance.subjectId;
    draft.teacherProfileIds = seance.teachers.map((member) => member.profileId);
    draft.room = seance.room ?? '';
    draft.startsAtLocal = seance.startsLocal.slice(11, 16);
    draft.endsAtLocal = seance.endsLocal.slice(11, 16);
    draft.byDay = rule ? rruleByDay(rule.rrule) : [dayCodeOf(seance.startsLocal.slice(0, 10))];
    draft.from = rule ? rule.startsOn : seance.startsLocal.slice(0, 10);
    draft.until = rule ? rruleUntil(rule.rrule) : '';
    isSeanceOpen = true;
  }

  function openExistingRule(rule: SeanceRuleItem) {
    timetableApi.reset();
    // Un créneau ne porte pas de pièce jointe : elles tiennent à une date.
    timetableApi.attachments = [];
    editing = null;
    editingRule = rule;
    draft.type = (rule.type ?? 'cours') as TSeanceType;
    draft.cohortId = rule.cohortId;
    draft.groupId = rule.groupId ?? NO_GROUP;
    draft.subjectId = rule.subjectId;
    draft.teacherProfileIds = rule.teachers.map((member) => member.profileId);
    draft.room = rule.room ?? '';
    draft.byDay = rruleByDay(rule.rrule);
    draft.startsAtLocal = rule.startsAtLocal;
    draft.endsAtLocal = rule.endsAtLocal;
    draft.from = rule.startsOn;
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

  /**
   * Les cases à professeur affichées.
   *
   * Toujours au moins une, même vide : un formulaire qui n'en montrerait aucune
   * tant que personne n'est nommé n'offrirait nulle part où nommer quelqu'un.
   */
  const teacherSlots = $derived(draft.teacherProfileIds.length === 0 ? [NO_TEACHER] : draft.teacherProfileIds);

  /**
   * Choisir la matière pose le professeur qui la tient dans cette classe.
   *
   * C'est le cas de toutes les heures sauf le remplacement, et la fiche du
   * membre le sait déjà : le redemander à chaque séance ferait ressaisir une
   * information qu'on possède. Le champ **reste modifiable** — le remplacement
   * est précisément ce qu'on ne peut pas déduire.
   *
   * Posé sur le changement, jamais dans un effet : un effet réécrirait le choix
   * du remplaçant à chaque frappe ailleurs dans le formulaire.
   */
  function pickSubject(subjectId: string | undefined) {
    draft.subjectId = subjectId ?? '';
    draft.teacherProfileIds = [...holdersOfDraftSlot];
  }

  function setTeacherAt(index: number, profileId: string) {
    const next = [...teacherSlots];
    next[index] = profileId;
    draft.teacherProfileIds = next;
  }

  /** Une case vide de plus, que le prochain choix remplira. */
  function addTeacherSlot() {
    draft.teacherProfileIds = [...teacherSlots, NO_TEACHER];
  }

  function removeTeacherAt(index: number) {
    draft.teacherProfileIds = teacherSlots.filter((_teacher, position) => position !== index);
  }

  function toggleDay(day: string, checked: boolean) {
    draft.byDay = checked ? [...draft.byDay, day] : draft.byDay.filter((code) => code !== day);
  }

  function commonFields() {
    return {
      type: draft.type,
      cohortId: draft.cohortId,
      groupId: draft.groupId === NO_GROUP ? null : draft.groupId,
      // Sans matière pour les natures qui n'en portent pas : envoyer celle qui
      // restait affichée écrirait une information fausse.
      subjectId: TYPES_WITHOUT_SUBJECT.includes(draft.type) ? null : draft.subjectId || null,
      // Les cases vides tombent ici et nulle part ailleurs : le brouillon a le
      // droit d'en porter une — c'est ce que voit quelqu'un qui vient d'ajouter
      // une ligne —, tandis que l'API n'attend que des identifiants.
      teacherProfileIds: draft.teacherProfileIds.filter((profileId) => profileId !== NO_TEACHER),
      room: draft.room.trim() === '' ? null : draft.room.trim()
    };
  }

  function toRulePayload() {
    return {
      ...commonFields(),
      startsOn: draft.from,
      startsAtLocal: draft.startsAtLocal,
      endsAtLocal: draft.endsAtLocal,
      rrule: draftToRrule({
        type: draft.type,
        cohortId: draft.cohortId,
        groupId: draft.groupId,
        subjectId: draft.subjectId,
        teacherProfileIds: draft.teacherProfileIds.filter((profileId) => profileId !== NO_TEACHER),
        room: draft.room,
        startsOn: draft.from,
        startsAtLocal: draft.startsAtLocal,
        endsAtLocal: draft.endsAtLocal,
        byDay: draft.byDay,
        interval: 1,
        until: draft.until
      })
    };
  }

  /**
   * Saves an occurrence's own line, detaching it from its slot.
   *
   * The date stays that of the occurrence: the days and the period shown belong
   * to the slot, and touching them here would say « toute la série ».
   */
  async function saveThisOne() {
    if (!editing || !canSaveSeance) return;

    const day = editing.startsLocal.slice(0, 10);
    const saved = await timetableApi.update(editing.id, {
      ...commonFields(),
      startsLocal: `${day}T${draft.startsAtLocal}`,
      endsLocal: `${day}T${draft.endsAtLocal}`
    });

    if (saved) {
      handleSeanceOpenChange(false);
      await reload();
    }
  }

  /** Saves the slot an occurrence belongs to — every occurrence to come follows. */
  async function saveTheSeries() {
    if (!ruleOfEditing || !canSaveSeance) return;

    const saved = await timetableApi.updateRule(ruleOfEditing.id, toRulePayload());

    if (saved) {
      handleSeanceOpenChange(false);
      await timetableApi.listRules();
      await reload();
    }
  }

  async function saveSeance() {
    if (!canSaveSeance) return;

    // Editing a slot stays a slot, whatever the period now says.
    if (editingRule) {
      const saved = await timetableApi.updateRule(editingRule.id, toRulePayload());

      if (saved) {
        handleSeanceOpenChange(false);
        await timetableApi.listRules();
        await reload();
      }

      return;
    }

    if (isRecurring) {
      const created = (await timetableApi.createRule(toRulePayload())) > 0;
      if (!created) return;

      // A standalone séance given a period becomes the slot: its line would
      // otherwise sit beside the occurrences the slot has just written.
      if (editing && !editing.ruleId) {
        await timetableApi.remove(editing.id, 'this');
      }

      handleSeanceOpenChange(false);
      await timetableApi.listRules();
      await reload();

      return;
    }

    const payload = {
      ...commonFields(),
      startsLocal: `${draft.from}T${draft.startsAtLocal}`,
      endsLocal: `${draft.from}T${draft.endsAtLocal}`
    };

    const saved = editing ? await timetableApi.update(editing.id, payload) : await timetableApi.create(payload);

    if (saved) {
      handleSeanceOpenChange(false);
      await reload();
    }
  }

  /**
   * Dragging or resizing a block writes it straight away — that is the point of
   * a calendar rather than a form.
   *
   * **The drop is reverted when the write fails.** Leaving the block where the
   * hand dropped it would show a timetable that does not exist, and the next
   * refresh would silently move it back; and an exception escaping here breaks
   * the calendar's own handlers, after which nothing opens at all — which is
   * exactly what happened.
   */
  async function moveSeance(seanceId: string, start: Date, end: Date, revert: () => void) {
    const seance = seances.find((row) => row.id === seanceId);

    if (!seance) {
      revert();
      return;
    }

    try {
      const saved = await timetableApi.update(seanceId, {
        cohortId: seance.cohortId,
        subjectId: seance.subjectId,
        // Déplacer une heure ne change pas qui l'assure : l'équipe est renvoyée
        // telle quelle, sans quoi la mise à jour la viderait.
        teacherProfileIds: seance.teachers.map((member) => member.profileId),
        room: seance.room,
        startsLocal: toLocalDateTime(start),
        endsLocal: toLocalDateTime(end)
      });

      if (!saved) {
        revert();
        return;
      }

      await reload();
    } catch {
      revert();
      snackbar.error('snackbar.timetable.save_failed');
    }
  }

  /** Removes a slot. Its past séances stay; the ones to come go with it. */
  async function removeRule(rule: SeanceRuleItem) {
    const removed = await timetableApi.removeRule(rule.id);

    if (removed) {
      await timetableApi.listRules();
      await reload();
    }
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

  /**
   * Les lectures qui demandent l'organisation attendent de la connaître.
   *
   * Elles partaient d'un `untrack` à la construction, donc **avant** que le
   * magasin `currentOrg` ne soit rempli : le client RPC n'ajoutait pas
   * l'en-tête `cio-org-id` et l'API répondait « Organization ID is required ».
   * Un effet gardé sur `$currentOrg` les tient jusqu'à ce que la question ait
   * un sens — c'est déjà ce que fait l'écran d'équipe.
   */
  $effect(() => {
    if (!$currentOrg) return;

    if (canWrite) void timetableApi.listRules();
    // Les groupes de toutes les classes, une fois : la modale y puise selon la
    // grille sur laquelle on trace, et un chargement par ouverture ferait
    // clignoter le champ.
    void timetableApi.listGroups();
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
        <div class="flex flex-wrap items-start justify-between gap-3">
          <!-- One grid per class, and which ones are open is a display
               preference kept in this browser — never in the database. -->
          <div class="space-y-1">
            <p class="text-sm font-medium">{$t('timetable.shown_classes')}</p>
            <div class="flex flex-wrap gap-3">
              {#each classes as klass (klass.id)}
                <label class="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={shownClassIds.includes(klass.id)}
                    onCheckedChange={(checked) => toggleClass(klass.id, checked === true)}
                  />
                  {klass.name}
                </label>
              {/each}
            </div>
          </div>

          <label class="flex items-center gap-2 text-sm">
            <Checkbox checked={onlyMine} onCheckedChange={(checked) => handleOnlyMineChange(checked === true)} />
            {$t('timetable.only_mine')}
          </label>
        </div>

        {#if classes.length === 0}
          <p class="ui:text-muted-foreground text-sm">{$t('timetable.no_class')}</p>
        {/if}

        {#if browser && shownClasses.length === 0}
          <p class="ui:text-muted-foreground text-sm">{$t('timetable.no_grid')}</p>
        {/if}

        {#if browser}
          {#await loadCalendar() then EventCalendar}
            <div class="space-y-6">
              {#each shownClasses as klass (klass.id)}
                <section class="space-y-2">
                  <h2 class="text-sm font-semibold">{klass.name}</h2>

                  <!--
                    L'équipe de la classe, une fois, au-dessus de sa grille.
                    Elle est fixée par la fiche des membres et ne change pas
                    d'une heure à l'autre : sa place est ici, pas répétée dans
                    chacun des blocs de la semaine.
                  -->
                  {#if teachersOfClass(klass.id).length > 0}
                    <div class="grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-3 lg:grid-cols-4">
                      {#each teachersOfClass(klass.id) as entry (entry.subject)}
                        <p class="truncate">
                          <span class="ui:text-muted-foreground">{entry.subject}</span>
                          <span class="font-medium">{entry.names.join(' + ')}</span>
                        </p>
                      {/each}
                    </div>
                  {/if}

                  <div class="rounded-md border p-2">
                    <EventCalendar.Calendar
                      plugins={[EventCalendar.TimeGrid, EventCalendar.Interaction]}
                      options={{
                        view: 'timeGridWeek',
                        firstDay: 1,
                        hiddenDays: [0],
                        locale: 'fr',
                        slotMinTime: '08:00:00',
                        // Jusqu'à 22 h : les séances de préparation se tiennent
                        // le soir, et une grille qui s'arrête à 20 h les cache
                        // sans le dire.
                        slotMaxTime: '22:30:00',
                        allDaySlot: false,
                        height: '60vh',
                        events: eventsOf(klass.id),
                        editable: canWrite,
                        selectable: canWrite,
                        datesSet: handleDatesSet,
                        eventClick: (info) => openExisting(String(info.event.id)),
                        select: (info) =>
                          openSeance(klass.id, toLocalDate(info.start), timeOf(info.start), timeOf(info.end)),
                        eventDrop: (info) =>
                          moveSeance(String(info.event.id), info.event.start, info.event.end, info.revert),
                        eventResize: (info) =>
                          moveSeance(String(info.event.id), info.event.start, info.event.end, info.revert)
                      }}
                    />
                  </div>
                </section>
              {/each}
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
                    {#each rule.teachers as member (member.profileId)}
                      <Badge variant="secondary">{member.name}</Badge>
                    {/each}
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
      <!--
        **Une ligne pour ce qu'est la séance** : le type, la matière, la salle,
        et le groupe quand c'est un TP.

        Les libellés sont partis : un sélecteur montre déjà sa valeur, et
        empiler « Type de séance » au-dessus de « Cours » disait deux fois la
        même chose sur deux fois la hauteur. La modale tenait sur un écran et
        demi pour cinq informations.
      -->
      <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Select.Root type="single" bind:value={draft.type}>
          <Select.Trigger class="w-full">{$t(`timetable.type.${draft.type}`)}</Select.Trigger>
          <Select.Content>
            {#each SEANCE_TYPES as seanceType (seanceType)}
              <Select.Item value={seanceType}>{$t(`timetable.type.${seanceType}`)}</Select.Item>
            {/each}
          </Select.Content>
        </Select.Root>

        {#if !TYPES_WITHOUT_SUBJECT.includes(draft.type)}
          <Select.Root type="single" value={draft.subjectId} onValueChange={pickSubject}>
            <Select.Trigger class="w-full">
              {subjectById.get(draft.subjectId)?.shortName ??
                subjectById.get(draft.subjectId)?.name ??
                $t('timetable.form.pick_subject')}
            </Select.Trigger>
            <Select.Content>
              {#each subjects as subject (subject.id)}
                <Select.Item value={subject.id}>{subject.name}</Select.Item>
              {/each}
            </Select.Content>
          </Select.Root>
        {/if}

        <Input bind:value={draft.room} placeholder={$t('timetable.form.room')} />

        <!--
          Le groupe **n'appartient qu'au TP**. Il tenait à la seule existence de
          groupes dans la classe, ce qui le proposait sur un cours magistral ;
          la nature de la séance est le bon critère, et elle est juste à gauche.
        -->
        {#if draft.type === 'tp' && groupsOfDraftClass.length > 0}
          <Select.Root type="single" bind:value={draft.groupId}>
            <Select.Trigger class="w-full">
              {groupsOfDraftClass.find((group) => group.id === draft.groupId)?.name ?? $t('timetable.form.whole_class')}
            </Select.Trigger>
            <Select.Content>
              <Select.Item value={NO_GROUP}>{$t('timetable.form.whole_class')}</Select.Item>
              {#each groupsOfDraftClass as group (group.id)}
                <Select.Item value={group.id}>{group.name}</Select.Item>
              {/each}
            </Select.Content>
          </Select.Root>
        {/if}
      </div>

      <!--
        **Les professeurs sur une seule ligne.** Celui que la fiche déclare tenir
        cette matière dans cette classe est posé d'office — c'est le cas de
        toutes les heures sauf le remplacement —, et il reste modifiable :
        justement pour le remplacement.
      -->
      <div class="flex flex-wrap items-center gap-2">
        {#each teacherSlots as slot, index (index)}
          <div class="flex min-w-0 flex-1 items-center gap-1">
            <Select.Root type="single" value={slot} onValueChange={(value) => setTeacherAt(index, value ?? NO_TEACHER)}>
              <Select.Trigger class="w-full">
                {teachingTeam.find((member) => member.profileId === slot)?.name ?? $t('timetable.form.no_teacher')}
              </Select.Trigger>
              <Select.Content>
                <Select.Item value={NO_TEACHER}>{$t('timetable.form.no_teacher')}</Select.Item>
                {#each teachersForSubject as member (member.profileId)}
                  <Select.Item value={member.profileId}>{member.name || member.email}</Select.Item>
                {/each}
              </Select.Content>
            </Select.Root>
            {#if index > 0}
              <IconButton
                tooltip={$t('timetable.form.remove_teacher')}
                size="icon-sm"
                onclick={() => removeTeacherAt(index)}
              >
                <XIcon size={14} />
              </IconButton>
            {/if}
          </div>
        {/each}
        {#if teacherSlots.length < 2}
          <IconButton tooltip={$t('timetable.form.add_teacher')} size="icon-sm" onclick={addTeacherSlot}>
            <PlusIcon size={14} />
          </IconButton>
        {/if}
      </div>

      <!-- The slot: which days, between which hours. -->
      <div class="space-y-2">
        <div class="flex flex-wrap items-center gap-3">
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
        <div class="grid grid-cols-2 gap-2">
          <Input type="time" bind:value={draft.startsAtLocal} aria-label={$t('timetable.form.starts_at')} />
          <Input type="time" bind:value={draft.endsAtLocal} aria-label={$t('timetable.form.ends_at')} />
        </div>
      </div>

      <!-- The period: from when to when. The end date is what decides whether
           this is one séance or a slot — no checkbox asks it a second time. -->
      <div class="space-y-2">
        <div class="grid grid-cols-2 gap-2">
          <Input type="date" bind:value={draft.from} aria-label={$t('timetable.form.from')} />
          <Input type="date" bind:value={draft.until} aria-label={$t('timetable.form.until')} />
        </div>
        <p class="ui:text-muted-foreground text-sm">
          {#if isRecurring}
            {$t('timetable.form.period_repeats', {
              days: draft.byDay.map(weekDayLabel).join(', '),
              until: draft.until
            })}
          {:else}
            {$t('timetable.form.period_once')}
          {/if}
        </p>
      </div>

      {#if ruleOfEditing}
        <p class="ui:text-muted-foreground text-sm">{$t('timetable.form.from_a_rule')}</p>
      {:else if editing && isRecurring}
        <p class="ui:text-muted-foreground text-sm">{$t('timetable.form.becomes_a_rule')}</p>
      {/if}

      <!--
        Les pièces jointes ne s'offrent que sur une séance déjà écrite : elles
        tiennent à une date, et il n'y a rien à quoi les attacher tant que la
        séance n'existe pas.
      -->
      {#if editing}
        <SeanceAttachments seanceId={editing.id} canAttach={canWrite} />
      {/if}

      <Dialog.Footer>
        {#if editing}
          <Button variant="secondary" onclick={() => (toCancel = editing)}
            >{$t('timetable.actions.cancel_seance')}</Button
          >
        {/if}
        <Button variant="secondary" onclick={() => handleSeanceOpenChange(false)}
          >{$t('scolarite.actions.cancel')}</Button
        >
        <!-- An occurrence gets two saves rather than a question asked afterwards:
             what a click applies to is written on the button pressed. -->
        {#if ruleOfEditing}
          <Button variant="secondary" disabled={!canSaveSeance} loading={timetableApi.isLoading} onclick={saveThisOne}>
            {$t('timetable.form.save_this_one')}
          </Button>
          <Button disabled={!canSaveSeance} loading={timetableApi.isLoading} onclick={saveTheSeries}>
            {$t('timetable.form.save_series')}
          </Button>
        {:else}
          <Button disabled={!canSaveSeance} loading={timetableApi.isLoading} onclick={saveSeance}>
            {$t('scolarite.actions.save')}
          </Button>
        {/if}
      </Dialog.Footer>
    </div></Dialog.Content
  >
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
