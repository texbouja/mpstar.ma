import { classroomio, type InferResponseType } from '$lib/utils/services/api';

/**
 * The timetable — a rule that generates, and the séances it produced.
 *
 * Every hour here is **wall-clock text** (`YYYY-MM-DDTHH:MM`): no offset, no
 * `Z`, nothing a timezone database has to resolve. « Lundi 8 h » is 8 o'clock on
 * the corridor clock, and the return to GMT of 20 September 2026 must not move
 * a single séance.
 */

export type ListTimetableRequest = typeof classroomio.timetable.$get;
export type ListTimetableSuccess = Extract<InferResponseType<ListTimetableRequest>, { success: true }>;
/** One séance as a calendar block shows it. */
export type SeanceItem = ListTimetableSuccess['data'][number];

export type ListClassGroupsRequest = (typeof classroomio.timetable)['groups']['$get'];
export type ListClassGroupsSuccess = Extract<InferResponseType<ListClassGroupsRequest>, { success: true }>;
/** Un groupe de TP ou de colle, avec son effectif. */
export type ClassGroupItem = ListClassGroupsSuccess['data'][number];

export type CreateClassGroupRequest = (typeof classroomio.timetable)['groups']['$post'];
export type UpdateClassGroupRequest = (typeof classroomio.timetable)['groups'][':groupId']['$put'];
export type DeleteClassGroupRequest = (typeof classroomio.timetable)['groups'][':groupId']['$delete'];

export type ListClassGroupMembersRequest = (typeof classroomio.timetable)['groups'][':groupId']['members']['$get'];
export type ListClassGroupMembersSuccess = Extract<InferResponseType<ListClassGroupMembersRequest>, { success: true }>;
/** Un élève dans un groupe, nommé. */
export type ClassGroupMemberItem = ListClassGroupMembersSuccess['data'][number];

export type SetClassGroupMembersRequest = (typeof classroomio.timetable)['groups'][':groupId']['members']['$put'];

export type ListSeanceAttachmentsRequest = (typeof classroomio.timetable)[':seanceId']['attachments']['$get'];
export type ListSeanceAttachmentsSuccess = Extract<InferResponseType<ListSeanceAttachmentsRequest>, { success: true }>;
/** Une pièce jointe telle que la modale la montre. */
export type SeanceAttachmentItem = ListSeanceAttachmentsSuccess['data'][number];

export type CreateSeanceAttachmentRequest = (typeof classroomio.timetable)[':seanceId']['attachments']['$post'];
export type DeleteSeanceAttachmentRequest =
  (typeof classroomio.timetable)[':seanceId']['attachments'][':attachmentId']['$delete'];

export type CreateSeanceRequest = typeof classroomio.timetable.$post;
export type UpdateSeanceRequest = (typeof classroomio.timetable)[':seanceId']['$put'];
export type DeleteSeanceRequest = (typeof classroomio.timetable)[':seanceId']['$delete'];

export type ListSeanceRulesRequest = (typeof classroomio.timetable)['rules']['$get'];
export type ListSeanceRulesSuccess = Extract<InferResponseType<ListSeanceRulesRequest>, { success: true }>;
/** One recurring slot, as the list of rules shows it. */
export type SeanceRuleItem = ListSeanceRulesSuccess['data'][number];

export type CreateSeanceRuleRequest = (typeof classroomio.timetable)['rules']['$post'];
export type UpdateSeanceRuleRequest = (typeof classroomio.timetable)['rules'][':ruleId']['$put'];
export type DeleteSeanceRuleRequest = (typeof classroomio.timetable)['rules'][':ruleId']['$delete'];

/** The séance form, as the dialog holds it — wall-clock text throughout. */
export interface SeanceDraft {
  /** Ce que l'heure est : `cours`, `tp`, `tipe` ou `preparation`. */
  type: string;
  cohortId: string;
  /** Vide pour la classe entière — le cas courant. */
  groupId: string;
  subjectId: string;
  /** Ceux qui assurent l'heure : un d'ordinaire, deux pour un TIPE. */
  teacherProfileIds: string[];
  room: string;
  startsLocal: string;
  endsLocal: string;
}

/** The recurring-slot form: the same fields, plus when it repeats and when it stops. */
export interface SeanceRuleDraft {
  type: string;
  cohortId: string;
  groupId: string;
  subjectId: string;
  teacherProfileIds: string[];
  room: string;
  startsOn: string;
  startsAtLocal: string;
  endsAtLocal: string;
  /** `MO`, `TU`, … — the days the slot falls on. */
  byDay: string[];
  /** Every week, every other week… */
  interval: number;
  /** `YYYY-MM-DD`, empty for « until further notice ». */
  until: string;
}
