import type { ListLedgerClassesSuccess, ListSubjectsSuccess } from '$features/assessment/utils/types';
import type { ListTimetableSuccess, SeanceItem } from '$features/timetable/utils/types';
import { classroomio, getApiHeaders, type InferResponseType } from '$lib/utils/services/api';
import { safeServerApi } from '$lib/utils/services/api/server';
import { redirect } from '@sveltejs/kit';

type ListTeachingTeamRequest = (typeof classroomio.cohort.classes)['teaching-team']['$get'];
type ListTeachingTeamSuccess = Extract<InferResponseType<ListTeachingTeamRequest>, { success: true }>;

/**
 * Ce que chaque enseignant tient — la fiche du membre, dont la grille se sert
 * pour ne proposer, sur une séance de maths en MPSI-1, que ceux qui la tiennent.
 *
 * Réservée à l'ADMIN comme le reste de l'écran d'équipe : un 403 se lit ici
 * comme « pas d'affectations connues », et la grille retombe alors sur le filtre
 * par matière.
 */
type ListTeamClassesRequest = (typeof classroomio.organization.team)['classes']['$get'];
type ListTeamClassesSuccess = Extract<InferResponseType<ListTeamClassesRequest>, { success: true }>;

/**
 * The wall-clock window the page opens on: the current week, plus a fortnight
 * ahead so paging forward does not blink.
 *
 * Days are built by arithmetic on `YYYY-MM-DD`, never through an instant — the
 * same reason the server stores wall clock (§ 5.2).
 */
function openingWindow() {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  const asDay = (day: Date) => `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;

  const monday = new Date(now);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const from = new Date(monday);
  from.setDate(from.getDate() - 7);
  const to = new Date(monday);
  to.setDate(to.getDate() + 21);

  return { from: asDay(from), to: asDay(to) };
}

export const load = async ({ parent, cookies, params }) => {
  const { orgId } = await parent();

  if (!orgId) {
    return {
      initialSeances: [] as SeanceItem[],
      classes: [],
      subjects: [],
      teachingTeam: [],
      teacherClasses: [],
      orgSlug: params.slug
    };
  }

  const headers = getApiHeaders(cookies, orgId);
  const window = openingWindow();

  // The teaching team is only offered to whoever may write, and the route says
  // so with a 403 — read as "no picker" rather than as a failure.
  const [seancesResult, classesResult, subjectsResult, teamResult, heldResult] = await Promise.all([
    safeServerApi<ListTimetableSuccess>(() => classroomio.timetable.$get({ query: window }, headers)),
    safeServerApi<ListLedgerClassesSuccess>(() => classroomio.assessment.classes.$get(undefined, headers)),
    safeServerApi<ListSubjectsSuccess>(() => classroomio.assessment.subjects.$get(undefined, headers)),
    safeServerApi<ListTeachingTeamSuccess>(() => classroomio.cohort.classes['teaching-team'].$get(undefined, headers)),
    safeServerApi<ListTeamClassesSuccess>(() => classroomio.organization.team.classes.$get(undefined, headers))
  ]);

  // The section is capability-gated. Anyone else who guesses the URL is sent
  // back to the org home rather than shown an error.
  if (!seancesResult.ok && (seancesResult.status === 401 || seancesResult.status === 403)) {
    throw redirect(302, `/org/${params.slug}`);
  }

  return {
    initialSeances: seancesResult.ok ? seancesResult.body.data : ([] as SeanceItem[]),
    classes: classesResult.ok ? classesResult.body.data : [],
    subjects: subjectsResult.ok ? subjectsResult.body.data : [],
    teachingTeam: teamResult.ok ? teamResult.body.data : [],
    teacherClasses: heldResult.ok ? heldResult.body.data : [],
    orgSlug: params.slug
  };
};
