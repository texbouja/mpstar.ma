import type {
  TCreateSeance,
  TCreateSeanceRule,
  TSeanceScope,
  TTimetableQuery,
  TUpdateSeance,
  TUpdateSeanceRule
} from '@cio/utils/validation/timetable';
import {
  type SeanceRow,
  type SeanceRuleRow,
  createSeance,
  createSeanceRule,
  createSeances,
  deleteRuleSeancesFrom,
  deleteSeance,
  deleteSeanceRule,
  getSeanceInOrg,
  getSeanceRuleInOrg,
  listRuleOccupiedDays,
  listSeanceRules,
  listSeancesInWindow,
  updateSeance,
  updateSeanceRule,
  addSeanceTeachers,
  listRuleTeacherIds,
  setSeanceRuleTeachers,
  setSeanceTeachers
} from '@cio/db/queries/timetable';
import { expandRule, shiftDays, truncateRuleBefore } from '@cio/core/services/timetable/recurrence';
import {
  getCohortById,
  listCohortIdsForMember,
  listCohortIdsForTeacher,
  listTeachingProfiles
} from '@cio/db/queries/cohort';
import { getSubjectById } from '@cio/db/queries/assessment';
import { requireGroupInClass } from '@api/services/timetable/class-group';
import { CAPABILITY, hasCapability } from '@cio/utils/constants';
import type { TSeance, TSeanceRule } from '@cio/db/types';

import { AppError, ErrorCodes } from '@api/utils/errors';

/**
 * The timetable service. A rule generates séances; the séances are what exist.
 *
 * No conflict detection in this lot — neither a room booked twice nor a teacher
 * in two places. Saying « conflit » while rooms are free text would be a promise
 * of reliability the data cannot keep (§ 5.5).
 */

/** Who is reading the timetable, and therefore how much of it he sees. */
export interface TimetableViewer {
  profileId: string;
  roleId: number | undefined;
}

/**
 * How far ahead a rule is written out.
 *
 * A rule with no `UNTIL` would otherwise generate forever. A school year is the
 * unit that makes sense, and the horizon is re-extended whenever the rule is
 * saved again — nothing here pretends to schedule a background job.
 */
const HORIZON_DAYS = 400;

async function requireClassInOrg(cohortId: string, organizationId: string) {
  const cohort = await getCohortById(cohortId);

  if (!cohort || cohort.organizationId !== organizationId || !cohort.niveau) {
    throw new AppError('Class not found', ErrorCodes.CLASS_NOT_FOUND, 404, 'cohortId');
  }

  return cohort;
}

/**
 * La matière, quand il y en a une.
 *
 * `null` passe : une étude, un DS, un TIPE ou un atelier ne sont la matière de
 * personne, et exiger un identifiant obligerait à en fabriquer une fausse.
 */
async function requireSubjectInOrg(subjectId: string | null | undefined, organizationId: string) {
  if (!subjectId) return null;

  const subject = await getSubjectById(subjectId);

  if (!subject || subject.organizationId !== organizationId) {
    throw new AppError('Subject not found', ErrorCodes.SUBJECT_NOT_FOUND, 404, 'subjectId');
  }

  return subject;
}

/** Only the teaching team stands in front of a class; `null` is allowed, and frequent. */
/**
 * Chaque personne nommée est-elle de l'équipe enseignante ?
 *
 * Une liste depuis la co-animation, et la garde vaut pour chacun : c'est le
 * second professeur d'un TIPE, ajouté d'un clic, qui aurait le plus de chances
 * d'être quelqu'un qui n'enseigne pas.
 */
async function requireTeachersOnTeam(teacherProfileIds: string[] | undefined, organizationId: string) {
  if (!teacherProfileIds || teacherProfileIds.length === 0) return;

  const team = await listTeachingProfiles(organizationId);
  const known = new Set(team.map((member) => member.profileId));

  if (teacherProfileIds.some((profileId) => !known.has(profileId))) {
    throw new AppError(
      'This person is not on the teaching team',
      ErrorCodes.CLASS_TEACHER_NOT_IN_TEAM,
      400,
      'teacherProfileIds'
    );
  }
}

async function requireSeanceInOrg(seanceId: string, organizationId: string): Promise<TSeance> {
  const seance = await getSeanceInOrg(seanceId, organizationId);
  if (!seance) {
    throw new AppError('Séance not found', ErrorCodes.SEANCE_NOT_FOUND, 404);
  }

  return seance;
}

async function requireRuleInOrg(ruleId: string, organizationId: string): Promise<TSeanceRule> {
  const rule = await getSeanceRuleInOrg(ruleId, organizationId);
  if (!rule) {
    throw new AppError('Recurring slot not found', ErrorCodes.SEANCE_RULE_NOT_FOUND, 404);
  }

  return rule;
}

/** The day after a wall-clock day — the exclusive bound of a one-day window. */
function nextDay(day: string): string {
  return shiftDays(day, 1);
}

/**
 * Whether an existing séance is the exact replica of what is being written:
 * same class, same subject, same hours, same teacher, same room.
 *
 * Everything must match. A TP split in two groups is the same class at the same
 * hour with two teachers and two rooms, and it must stay writable.
 */
/** Deux équipes identiques, quel que soit l'ordre : la liste vient d'un écran, pas d'un tri. */
function sameTeam(existing: { profileId: string }[], candidate: string[]): boolean {
  if (existing.length !== candidate.length) return false;

  const known = new Set(existing.map((member) => member.profileId));

  return candidate.every((profileId) => known.has(profileId));
}

function isReplica(
  seance: SeanceRow,
  candidate: {
    subjectId: string | null;
    teacherProfileIds?: string[];
    groupId?: string | null;
    room: string | null;
    startsLocal: string;
    endsLocal: string;
  }
): boolean {
  return (
    (seance.subjectId ?? null) === (candidate.subjectId ?? null) &&
    // Deux TP au même moment, même matière, même salle mais **groupes
    // différents** ne sont pas une réplique : c'est précisément la forme d'un
    // TP dédoublé. Sans cette ligne, la seconde moitié de la classe serait
    // refusée comme un double clic.
    (seance.groupId ?? null) === (candidate.groupId ?? null) &&
    seance.startsLocal.slice(0, 16) === candidate.startsLocal.slice(0, 16) &&
    seance.endsLocal.slice(0, 16) === candidate.endsLocal.slice(0, 16) &&
    sameTeam(seance.teachers, candidate.teacherProfileIds ?? []) &&
    (seance.room ?? null) === (candidate.room ?? null)
  );
}

/** Today, as a wall-clock day. The only place the service asks what day it is. */
function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Reads a window of the timetable.
 *
 * **Reading asks for no capability, only for a portée** (§ 5.3). Whoever lays
 * the timetable down reads all of it; anyone else reads the classes he belongs
 * to or holds — plus, whatever his classes, the séances he is standing in front
 * of. That last union matters: a colleague standing in for one hour is not a
 * member of that class, and the hour is still his.
 */
export async function listTimetableService(
  organizationId: string,
  query: TTimetableQuery,
  viewer: TimetableViewer
): Promise<SeanceRow[]> {
  if (hasCapability(viewer.roleId, CAPABILITY.TIMETABLE_WRITE)) {
    return listSeancesInWindow({
      organizationId,
      from: query.from,
      to: query.to,
      cohortIds: query.cohortId ? [query.cohortId] : undefined,
      teacherProfileId: query.teacherProfileId
    });
  }

  const [heldClasses, memberships] = await Promise.all([
    listCohortIdsForTeacher(viewer.profileId, organizationId),
    listCohortIdsForMember(viewer.profileId, organizationId)
  ]);

  const visibleCohortIds = new Set([...heldClasses, ...memberships]);
  const askedFor = query.cohortId;

  // A class he neither holds nor belongs to is not refused, it is narrowed: he
  // is answered the hours **he** stands in front of there, and nothing else. A
  // 404 would both hide his own hour and tell him the class exists.
  if (askedFor && !visibleCohortIds.has(askedFor)) {
    return listSeancesInWindow({
      organizationId,
      from: query.from,
      to: query.to,
      cohortIds: [askedFor],
      teacherProfileId: viewer.profileId
    });
  }

  const [ofHisClasses, ofHisOwn] = await Promise.all([
    listSeancesInWindow({
      organizationId,
      from: query.from,
      to: query.to,
      cohortIds: askedFor ? [askedFor] : [...visibleCohortIds],
      teacherProfileId: query.teacherProfileId
    }),
    listSeancesInWindow({
      organizationId,
      from: query.from,
      to: query.to,
      cohortIds: askedFor ? [askedFor] : undefined,
      teacherProfileId: viewer.profileId
    })
  ]);

  const byId = new Map(ofHisClasses.map((seance) => [seance.id, seance]));
  for (const seance of ofHisOwn) byId.set(seance.id, seance);

  return [...byId.values()].sort((first, second) => first.startsLocal.localeCompare(second.startsLocal));
}

export async function createSeanceService(
  organizationId: string,
  profileId: string,
  data: TCreateSeance
): Promise<TSeance> {
  await requireClassInOrg(data.cohortId, organizationId);
  await requireSubjectInOrg(data.subjectId, organizationId);
  await requireTeachersOnTeam(data.teacherProfileIds, organizationId);
  await requireGroupInClass(data.groupId, data.cohortId, organizationId);

  // An exact replica is refused rather than written: two identical lines on the
  // same hour are never a timetable, they are a double click. Two séances of the
  // same class at the same hour with **different** teachers or rooms stay legal
  // — that is a TP split in two groups, not a duplicate.
  const sameDay = await listSeancesInWindow({
    organizationId,
    from: data.startsLocal.slice(0, 10),
    to: nextDay(data.startsLocal.slice(0, 10)),
    cohortIds: [data.cohortId]
  });

  if (sameDay.some((seance) => isReplica(seance, data))) {
    throw new AppError('An identical séance already exists', ErrorCodes.SEANCE_DUPLICATE, 409);
  }

  const created = await createSeance({
    organizationId,
    cohortId: data.cohortId,
    subjectId: data.subjectId,
    type: data.type,
    groupId: data.groupId,
    room: data.room,
    startsLocal: `${data.startsLocal}:00`,
    endsLocal: `${data.endsLocal}:00`,
    createdByProfileId: profileId
  });

  if (!created) {
    throw new AppError('Failed to create the séance', ErrorCodes.SEANCE_CREATE_FAILED, 500);
  }

  await setSeanceTeachers(created.id, data.teacherProfileIds);

  return created;
}

/**
 * Moves, re-rooms or re-staffs one séance — and **detaches it from its rule**.
 *
 * Touching an occurrence is a decision about that day; regenerating the rule
 * afterwards must not undo it. This is what `is_detached` buys, and it is set
 * here rather than left to the caller.
 */
export async function updateSeanceService(
  seanceId: string,
  organizationId: string,
  data: TUpdateSeance
): Promise<TSeance> {
  const existing = await requireSeanceInOrg(seanceId, organizationId);

  if (data.cohortId !== undefined) await requireClassInOrg(data.cohortId, organizationId);
  if (data.subjectId !== undefined) await requireSubjectInOrg(data.subjectId, organizationId);
  if (data.teacherProfileIds !== undefined) await requireTeachersOnTeam(data.teacherProfileIds, organizationId);

  // La classe de référence est celle que la requête pose, ou celle déjà écrite :
  // déplacer une séance de groupe vers une autre classe sans changer son groupe
  // laisserait un groupe étranger attaché à la classe d'arrivée.
  if (data.groupId !== undefined) {
    await requireGroupInClass(data.groupId, data.cohortId ?? existing.cohortId, organizationId);
  }

  const updated = await updateSeance(seanceId, {
    ...(data.cohortId !== undefined ? { cohortId: data.cohortId } : {}),
    ...(data.subjectId !== undefined ? { subjectId: data.subjectId } : {}),

    ...(data.groupId !== undefined ? { groupId: data.groupId } : {}),
    ...(data.room !== undefined ? { room: data.room } : {}),
    startsLocal: `${data.startsLocal}:00`,
    endsLocal: `${data.endsLocal}:00`,
    ...(existing.ruleId ? { isDetached: true } : {})
  });

  if (!updated) {
    throw new AppError('Failed to update the séance', ErrorCodes.SEANCE_UPDATE_FAILED, 500);
  }

  if (data.teacherProfileIds !== undefined) {
    await setSeanceTeachers(seanceId, data.teacherProfileIds);
  }

  return updated;
}

/**
 * Cancels a séance, and — on `series` — everything the rule would produce after
 * it.
 *
 * The two exceptions of the norm, and nothing else: `this` removes the line and
 * records the day in the rule's `EXDATE`, so a later regeneration does not bring
 * it back; `series` truncates the rule with `UNTIL` at the day before, then
 * clears the occurrences that follow.
 */
export async function deleteSeanceService(
  seanceId: string,
  organizationId: string,
  scope: TSeanceScope['scope']
): Promise<{ removed: number }> {
  const seance = await requireSeanceInOrg(seanceId, organizationId);
  const day = seance.startsLocal.slice(0, 10);

  if (scope === 'series' && seance.ruleId) {
    const rule = await requireRuleInOrg(seance.ruleId, organizationId);
    await updateSeanceRule(rule.id, { rrule: truncateRuleBefore(rule.rrule, day) });
    const removed = await deleteRuleSeancesFrom(rule.id, day);

    // The occurrence the caller pointed at is itself part of the tail, unless a
    // hand had detached it — in which case it is removed explicitly.
    if (seance.isDetached) {
      await deleteSeance(seance.id);

      return { removed: removed + 1 };
    }

    return { removed };
  }

  if (seance.ruleId) {
    const rule = await requireRuleInOrg(seance.ruleId, organizationId);
    const exdates = [...new Set([...(rule.exdates ?? []), day])];
    await updateSeanceRule(rule.id, { exdates });
  }

  const removed = await deleteSeance(seance.id);
  if (!removed) {
    throw new AppError('Failed to delete the séance', ErrorCodes.SEANCE_DELETE_FAILED, 500);
  }

  return { removed: 1 };
}

// ── The rules ─────────────────────────────────────────────────────

export async function listSeanceRulesService(organizationId: string, cohortId?: string): Promise<SeanceRuleRow[]> {
  return listSeanceRules(organizationId, cohortId);
}

/**
 * Writes out the occurrences of a rule from `fromDay`, skipping the days that
 * already carry one.
 *
 * Materialisation is what makes the appel possible: the rule is never consulted
 * to read a timetable, only to produce the lines somebody will teach (§ 5.1).
 */
async function materialise(rule: TSeanceRule, fromDay: string, profileId: string): Promise<number> {
  const horizon = shiftDays(fromDay, HORIZON_DAYS);
  const occupied = new Set(await listRuleOccupiedDays(rule.id, fromDay));
  // L'équipe du créneau, lue une fois et recopiée sur chaque séance produite :
  // c'est elle qui fait qu'un TIPE apparaît dans l'emploi du temps de ses deux
  // professeurs, semaine après semaine.
  const teacherProfileIds = await listRuleTeacherIds(rule.id);

  // Les jours que porte déjà une séance **posée à la main** et identique :
  // écrire une seconde ligne donnerait deux copies de la même heure.
  const existing = await listSeancesInWindow({
    organizationId: rule.organizationId,
    from: fromDay,
    to: horizon,
    cohortIds: [rule.cohortId]
  });

  for (const seance of existing) {
    // **Une séance produite par une autre règle n'occupe pas le jour.** Elle le
    // faisait, et cela effaçait des heures : régénérer une règle commence par
    // supprimer ses propres séances, et si une règle voisine était jugée
    // « réplique », le jour était déclaré occupé et l'occurrence n'était jamais
    // réécrite. Deux créneaux récurrents sur la même heure — un TP dédoublé —
    // se détruisaient ainsi l'un l'autre à la première édition, en silence.
    //
    // Les jours de cette règle-ci restent couverts, détachés compris, par
    // `listRuleOccupiedDays` ci-dessus : c'est là, et non ici, que se joue le
    // « ne pas se dupliquer soi-même ».
    if (seance.ruleId) continue;

    const day = seance.startsLocal.slice(0, 10);
    const replica = isReplica(seance, {
      subjectId: rule.subjectId,
      teacherProfileIds,
      groupId: rule.groupId,
      room: rule.room,
      startsLocal: `${day}T${rule.startsAtLocal}`,
      endsLocal: `${day}T${rule.endsAtLocal}`
    });

    if (replica) occupied.add(day);
  }

  const occurrences = expandRule(
    {
      rrule: rule.rrule,
      startsOn: rule.startsOn,
      startsAtLocal: rule.startsAtLocal,
      exdates: rule.exdates ?? []
    },
    fromDay,
    horizon
  ).filter((occurrence) => !occupied.has(occurrence.date));

  const createdIds = await createSeances(
    occurrences.map((occurrence) => ({
      organizationId: rule.organizationId,
      cohortId: rule.cohortId,
      subjectId: rule.subjectId,
      type: rule.type,
      // Le groupe descend de la règle vers chaque séance : sans cela, une
      // récurrence de TP régénérée rendrait des séances de classe entière.
      groupId: rule.groupId,
      room: rule.room,
      startsLocal: `${occurrence.date}T${rule.startsAtLocal}:00`,
      endsLocal: `${occurrence.date}T${rule.endsAtLocal}:00`,
      timezone: rule.timezone,
      ruleId: rule.id,
      createdByProfileId: profileId
    }))
  );

  // L'équipe se pose en une écriture pour toute la matérialisation : une par
  // séance ferait autant d'allers-retours qu'il y a de semaines dans l'année.
  if (teacherProfileIds.length > 0 && createdIds.length > 0) {
    await addSeanceTeachers(
      createdIds.flatMap((seanceId) => teacherProfileIds.map((profileId) => ({ seanceId, profileId })))
    );
  }

  return createdIds.length;
}

export async function createSeanceRuleService(
  organizationId: string,
  profileId: string,
  data: TCreateSeanceRule
): Promise<{ rule: TSeanceRule; created: number }> {
  await requireClassInOrg(data.cohortId, organizationId);
  await requireSubjectInOrg(data.subjectId, organizationId);
  await requireTeachersOnTeam(data.teacherProfileIds, organizationId);
  await requireGroupInClass(data.groupId, data.cohortId, organizationId);

  const rule = await createSeanceRule({
    organizationId,
    cohortId: data.cohortId,
    subjectId: data.subjectId,
    type: data.type,
    groupId: data.groupId,
    room: data.room,
    startsOn: data.startsOn,
    startsAtLocal: data.startsAtLocal,
    endsAtLocal: data.endsAtLocal,
    rrule: data.rrule,
    createdByProfileId: profileId
  });

  if (!rule) {
    throw new AppError('Failed to create the recurring slot', ErrorCodes.SEANCE_RULE_CREATE_FAILED, 500);
  }

  // L'équipe avant la matérialisation : celle-ci la relit pour en doter chaque
  // séance, et l'ordre inverse produirait une année de séances sans personne
  // devant.
  await setSeanceRuleTeachers(rule.id, data.teacherProfileIds);

  const created = await materialise(rule, data.startsOn, profileId);

  // A rule that produces nothing is a rule nobody can see, and almost always a
  // mistake in its days: said out loud rather than left as an empty week.
  if (created === 0) {
    throw new AppError('This rule produces no séance in the year ahead', ErrorCodes.SEANCE_RULE_EMPTY, 400, 'rrule');
  }

  return { rule, created };
}

/**
 * Rewrites a rule, and its **future** occurrences.
 *
 * The past is left exactly as it was — a timetable is also a record of what was
 * taught — and detached occurrences are left alone at any date, since somebody
 * decided them one by one.
 */
export async function updateSeanceRuleService(
  ruleId: string,
  organizationId: string,
  profileId: string,
  data: TUpdateSeanceRule
): Promise<{ rule: TSeanceRule; created: number; removed: number }> {
  await requireRuleInOrg(ruleId, organizationId);
  await requireClassInOrg(data.cohortId, organizationId);
  await requireSubjectInOrg(data.subjectId, organizationId);
  await requireTeachersOnTeam(data.teacherProfileIds, organizationId);
  await requireGroupInClass(data.groupId, data.cohortId, organizationId);

  const updated = await updateSeanceRule(ruleId, {
    cohortId: data.cohortId,
    subjectId: data.subjectId,
    type: data.type,
    groupId: data.groupId,
    room: data.room,
    startsOn: data.startsOn,
    startsAtLocal: data.startsAtLocal,
    endsAtLocal: data.endsAtLocal,
    rrule: data.rrule
  });

  if (!updated) {
    throw new AppError('Failed to update the recurring slot', ErrorCodes.SEANCE_RULE_UPDATE_FAILED, 500);
  }

  await setSeanceRuleTeachers(ruleId, data.teacherProfileIds);

  const from = today();
  const removed = await deleteRuleSeancesFrom(ruleId, from);
  const created = await materialise(updated, from, profileId);

  return { rule: updated, created, removed };
}

/**
 * Removes a rule, and its future occurrences with it.
 *
 * What was already taught stays: past séances keep their line, and their appel.
 * Detached ones stay too, at any date — they are no longer the rule's business.
 */
export async function deleteSeanceRuleService(ruleId: string, organizationId: string): Promise<{ removed: number }> {
  await requireRuleInOrg(ruleId, organizationId);

  const removed = await deleteRuleSeancesFrom(ruleId, today());
  await deleteSeanceRule(ruleId);

  return { removed };
}
