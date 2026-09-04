import * as z from 'zod';

/**
 * The timetable — concrete séances, and nothing that generates them.
 *
 * Model A of the plan (prd/scolarite/classes-seances-assiduite.md § 5.1): the
 * timetable **is** the set of séances. There is no recurrence rule here, and no
 * schema should grow one by accident: a weekly rule costs little, its exceptions
 * — bank holidays, A/B weeks, a colleague standing in — cost every week.
 */

/** A séance opens a class, for one subject, in one room, between two instants. */
export const ZCreateSeance = z
  .object({
    cohortId: z.string().uuid(),
    subjectId: z.string().uuid(),
    /** Null on purpose: a slot is often laid down before anyone is put in front of it. */
    teacherProfileId: z.string().uuid().nullable().default(null),
    /** Free text while rooms are not a resource — a table of rooms is a separate job. */
    room: z.string().trim().max(120).nullable().default(null),
    startsAt: z.string().datetime({ offset: true }),
    endsAt: z.string().datetime({ offset: true })
  })
  .refine((value) => value.startsAt < value.endsAt, {
    message: 'A séance ends after it starts',
    path: ['endsAt']
  });
export type TCreateSeance = z.infer<typeof ZCreateSeance>;

/**
 * The two instants travel together, as the two dates of a term do: an order rule
 * cannot be checked against a value the payload does not carry.
 */
export const ZUpdateSeance = z
  .object({
    cohortId: z.string().uuid().optional(),
    subjectId: z.string().uuid().optional(),
    teacherProfileId: z.string().uuid().nullable().optional(),
    room: z.string().trim().max(120).nullable().optional(),
    startsAt: z.string().datetime({ offset: true }),
    endsAt: z.string().datetime({ offset: true })
  })
  .refine((value) => value.startsAt < value.endsAt, {
    message: 'A séance ends after it starts',
    path: ['endsAt']
  });
export type TUpdateSeance = z.infer<typeof ZUpdateSeance>;

export const ZSeanceParam = z.object({ seanceId: z.string().uuid() });
export type TSeanceParam = z.infer<typeof ZSeanceParam>;

/** The window a timetable is read on, plus the axes it may be narrowed to. */
export const ZTimetableQuery = z.object({
  from: z.string().datetime({ offset: true }),
  to: z.string().datetime({ offset: true }),
  cohortId: z.string().uuid().optional(),
  teacherProfileId: z.string().uuid().optional()
});
export type TTimetableQuery = z.infer<typeof ZTimetableQuery>;

/**
 * « Dupliquer cette semaine sur la période » — the whole of the recurrence
 * story, and it is an action rather than a rule.
 *
 * It writes lines and says how many: what exists afterwards is séances, each of
 * which can be moved or cancelled on its own, with no exception to model.
 */
export const ZDuplicateWeek = z
  .object({
    cohortId: z.string().uuid(),
    /** Any instant inside the week to copy; the service resolves it to the Monday. */
    weekOf: z.string().datetime({ offset: true }),
    /** The last day covered, inclusive. */
    until: z.string().datetime({ offset: true })
  })
  .refine((value) => value.weekOf < value.until, {
    message: 'The period ends after the week it repeats',
    path: ['until']
  });
export type TDuplicateWeek = z.infer<typeof ZDuplicateWeek>;
