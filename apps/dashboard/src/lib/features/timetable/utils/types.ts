import { classroomio, type InferResponseType } from '$lib/utils/services/api';

/**
 * The timetable — concrete séances. Request types are inferred from the RPC
 * client, response types narrowed to the success arm; nothing is imported from
 * `@cio/db/queries`.
 */

export type ListTimetableRequest = typeof classroomio.timetable.$get;
export type ListTimetableSuccess = Extract<InferResponseType<ListTimetableRequest>, { success: true }>;
/** One séance as a grid block shows it: its class, its subject, who stands in front, and where. */
export type SeanceItem = ListTimetableSuccess['data'][number];

export type CreateSeanceRequest = typeof classroomio.timetable.$post;
export type UpdateSeanceRequest = (typeof classroomio.timetable)[':seanceId']['$put'];
export type DeleteSeanceRequest = (typeof classroomio.timetable)[':seanceId']['$delete'];
export type DuplicateWeekRequest = (typeof classroomio.timetable)['duplicate-week']['$post'];

/** The séance form, as the dialog holds it: local datetime strings until it is sent. */
export interface SeanceDraft {
  cohortId: string;
  subjectId: string;
  teacherProfileId: string;
  room: string;
  startsAt: string;
  endsAt: string;
}
