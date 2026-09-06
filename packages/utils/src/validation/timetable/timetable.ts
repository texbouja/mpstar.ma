import * as z from 'zod';

/**
 * The timetable — a rule that generates, and the séances it produced.
 *
 * **Everything here is wall-clock text.** A séance is « lundi 8 h », not an
 * instant: the offset in force that day belongs to the reader's clock, not to
 * the stored value (prd/scolarite/classes-seances-assiduite.md § 5.2). No field
 * of this module carries a `Z`, an offset, or anything a timezone database
 * would have to resolve at write time.
 */

/** `YYYY-MM-DD` — a day in the school's own timezone. */
export const ZLocalDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'A day is written YYYY-MM-DD');
/** `YYYY-MM-DDTHH:MM` — a wall-clock moment, with no offset by design. */
export const ZLocalDateTime = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'A wall-clock moment is written YYYY-MM-DDTHH:MM');
/** `HH:MM` — a wall-clock time of day. */
export const ZLocalTime = z.string().regex(/^\d{2}:\d{2}$/, 'A time is written HH:MM');

/**
 * The recurrence rule body of RFC 5545, without `DTSTART`.
 *
 * `FREQ` is required and checked here rather than defaulted downstream: a rule
 * whose frequency cannot be read must be refused at the door, never turned into
 * « every week » by a fallback — that would fill a timetable with séances
 * nobody asked for.
 */
export const ZRrule = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .refine((value) => /(^|;)FREQ=(DAILY|WEEKLY|MONTHLY|YEARLY)(;|$)/i.test(value), {
    message: 'A rule must name a readable FREQ'
  });

/**
 * Ce qu'une heure est.
 *
 * Sept valeurs et pas une liste libre : chacune commande un comportement — le
 * TP vise un groupe, le TIPE réunit deux professeurs, la préparation se tient
 * le soir. Une huitième serait un besoin nouveau, pas une saisie.
 *
 * **`etude` et `preparation` occupent le même créneau et ne sont pas la même
 * chose** : l'étude est obligatoire et sans professeur, la préparation se tient
 * avec lui. Les confondre ferait disparaître la seule information que la
 * distinction porte.
 *
 * `ds` et `atelier` n'ont pas non plus de matière au sens du bulletin — le
 * devoir surveillé en porte une, mais c'est l'évaluation qui la dit, pas
 * l'heure.
 */
export const ZSeanceType = z.enum(['cours', 'tp', 'tipe', 'preparation', 'etude', 'ds', 'atelier']);
export type TSeanceType = z.infer<typeof ZSeanceType>;

const seanceShape = {
  type: ZSeanceType.default('cours'),
  /** Facultative : une étude, un DS ou un atelier ne sont la matière de personne. */
  cohortId: z.string().uuid(),
  /**
   * Le groupe visé, ou `null` pour la classe entière — le cas courant.
   *
   * Un TP en deux groupes est deux séances au même moment, chacune nommant le
   * sien ; c'est ce champ qui rendra l'appel juste, sans quoi chacune ouvrirait
   * la classe entière.
   */
  groupId: z.string().uuid().nullable().default(null),
  subjectId: z.string().uuid().nullable().default(null),
  /**
   * Ceux qui assurent l'heure — vide permis, une liste par nature.
   *
   * Vide parce qu'un créneau se pose souvent avant qu'on sache qui sera devant ;
   * une liste parce que le TIPE se tient à deux professeurs dans une seule
   * salle. Deux est la règle observée, la borne est là contre la saisie folle.
   */
  teacherProfileIds: z.array(z.string().uuid()).max(4).default([]),
  /** Free text while rooms are not a resource — a table of rooms is a separate job. */
  room: z.string().trim().max(120).nullable().default(null)
};

export const ZCreateSeance = z
  .object({
    ...seanceShape,
    startsLocal: ZLocalDateTime,
    endsLocal: ZLocalDateTime
  })
  .refine((value) => value.startsLocal < value.endsLocal, {
    message: 'A séance ends after it starts',
    path: ['endsLocal']
  });
export type TCreateSeance = z.infer<typeof ZCreateSeance>;

/** The two moments travel together, as the two dates of a term do: an order rule cannot check a value the payload omits. */
export const ZUpdateSeance = z
  .object({
    cohortId: z.string().uuid().optional(),
    type: ZSeanceType.optional(),
    groupId: z.string().uuid().nullable().optional(),
    subjectId: z.string().uuid().optional(),
    teacherProfileIds: z.array(z.string().uuid()).max(4).optional(),
    room: z.string().trim().max(120).nullable().optional(),
    startsLocal: ZLocalDateTime,
    endsLocal: ZLocalDateTime
  })
  .refine((value) => value.startsLocal < value.endsLocal, {
    message: 'A séance ends after it starts',
    path: ['endsLocal']
  });
export type TUpdateSeance = z.infer<typeof ZUpdateSeance>;

/**
 * Le découpage d'une classe.
 *
 * Deux natures et deux seulement : le **TP**, la classe coupée en deux, et la
 * **colle**, un trinôme le plus souvent. Une troisième nature serait un besoin
 * nouveau, pas une valeur libre à saisir.
 */
/**
 * Ce qu'on dépose sur une séance.
 *
 * Deux natures : un fichier téléversé chez nous, ou un lien — qui est le cas le
 * plus fréquent et ne coûte aucun stockage. Le lien exige une URL, le fichier
 * exige l'identifiant de l'objet déjà téléversé ; le refuser ici évite une ligne
 * qui ne mène nulle part.
 */
export const ZCreateSeanceAttachment = z
  .object({
    kind: z.enum(['file', 'link']),
    title: z.string().trim().min(1).max(240),
    url: z.string().url().optional(),
    assetId: z.string().uuid().optional(),
    byteSize: z.number().int().positive().optional(),
    mimeType: z.string().max(200).optional()
  })
  .refine((value) => (value.kind === 'link' ? Boolean(value.url) : Boolean(value.assetId || value.url)), {
    message: 'A link needs a URL, a file needs the object that was uploaded',
    path: ['url']
  });
export type TCreateSeanceAttachment = z.infer<typeof ZCreateSeanceAttachment>;

export const ZSeanceAttachmentParam = z.object({
  seanceId: z.string().uuid(),
  attachmentId: z.string().uuid()
});
export type TSeanceAttachmentParam = z.infer<typeof ZSeanceAttachmentParam>;

export const ZClassGroupKind = z.enum(['TP', 'COLLE']);
export type TClassGroupKind = z.infer<typeof ZClassGroupKind>;

export const ZCreateClassGroup = z.object({
  cohortId: z.string().uuid(),
  kind: ZClassGroupKind,
  name: z.string().trim().min(1).max(120),
  position: z.number().int().min(0).max(999).default(0)
});
export type TCreateClassGroup = z.infer<typeof ZCreateClassGroup>;

export const ZUpdateClassGroup = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  position: z.number().int().min(0).max(999).optional()
});
export type TUpdateClassGroup = z.infer<typeof ZUpdateClassGroup>;

/** La composition, en entier : l'écran montre la liste complète et l'envoie complète. */
export const ZSetClassGroupMembers = z.object({
  profileIds: z.array(z.string().uuid()).max(200)
});
export type TSetClassGroupMembers = z.infer<typeof ZSetClassGroupMembers>;

export const ZClassGroupParam = z.object({ groupId: z.string().uuid() });
export type TClassGroupParam = z.infer<typeof ZClassGroupParam>;

export const ZClassGroupQuery = z.object({ cohortId: z.string().uuid().optional() });
export type TClassGroupQuery = z.infer<typeof ZClassGroupQuery>;

export const ZSeanceParam = z.object({ seanceId: z.string().uuid() });
export type TSeanceParam = z.infer<typeof ZSeanceParam>;

export const ZSeanceRuleParam = z.object({ ruleId: z.string().uuid() });
export type TSeanceRuleParam = z.infer<typeof ZSeanceRuleParam>;

/** The window a timetable is read on, in wall-clock days, plus the axes it may be narrowed to. */
export const ZTimetableQuery = z.object({
  from: ZLocalDate,
  to: ZLocalDate,
  cohortId: z.string().uuid().optional(),
  teacherProfileId: z.string().uuid().optional()
});
export type TTimetableQuery = z.infer<typeof ZTimetableQuery>;

/**
 * A recurring slot — « le lundi 8 h–10 h, maths, MPSI 1, salle B12 ».
 *
 * The rule carries the hours; the séances it produces carry the days. `rrule`
 * says when it repeats and, through `UNTIL`, when it stops.
 */
export const ZCreateSeanceRule = z
  .object({
    ...seanceShape,
    startsOn: ZLocalDate,
    startsAtLocal: ZLocalTime,
    endsAtLocal: ZLocalTime,
    rrule: ZRrule
  })
  .refine((value) => value.startsAtLocal < value.endsAtLocal, {
    message: 'A séance ends after it starts',
    path: ['endsAtLocal']
  });
export type TCreateSeanceRule = z.infer<typeof ZCreateSeanceRule>;

export const ZUpdateSeanceRule = ZCreateSeanceRule;
export type TUpdateSeanceRule = z.infer<typeof ZUpdateSeanceRule>;

/**
 * What a change to a generated occurrence applies to.
 *
 * The only interface question recurrence adds, and it must never be guessed:
 * `this` touches the line alone and detaches it from its rule; `series` rewrites
 * the rule — deleting means `UNTIL` set to the day before, in the norm's terms.
 */
export const ZSeanceScope = z.object({ scope: z.enum(['this', 'series']).default('this') });
export type TSeanceScope = z.infer<typeof ZSeanceScope>;

/** An occurrence-level exception: the day a rule must skip. */
export const ZSkipOccurrence = z.object({ date: ZLocalDate });
export type TSkipOccurrence = z.infer<typeof ZSkipOccurrence>;
