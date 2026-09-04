import type { ListLedgerClassesSuccess, ListSubjectsSuccess } from '$features/assessment/utils/types';
import type { ListTimetableSuccess, SeanceItem } from '$features/timetable/utils/types';
import { classroomio, getApiHeaders, type InferResponseType } from '$lib/utils/services/api';
import { safeServerApi } from '$lib/utils/services/api/server';
import { redirect } from '@sveltejs/kit';

type ListTeachingTeamRequest = (typeof classroomio.cohort.classes)['teaching-team']['$get'];
type ListTeachingTeamSuccess = Extract<InferResponseType<ListTeachingTeamRequest>, { success: true }>;

/** The Monday 00:00 UTC of the current week — the window the page opens on. */
function currentWeekWindow() {
  const now = new Date();
  const daysSinceMonday = (now.getUTCDay() + 6) % 7;
  const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - daysSinceMonday));
  const nextMonday = new Date(monday.getTime() + 7 * 24 * 60 * 60 * 1000);

  return { from: monday.toISOString(), to: nextMonday.toISOString() };
}

export const load = async ({ parent, cookies, params }) => {
  const { orgId } = await parent();

  if (!orgId) {
    return { initialSeances: [] as SeanceItem[], classes: [], subjects: [], teachingTeam: [], orgSlug: params.slug };
  }

  const headers = getApiHeaders(cookies, orgId);
  const window = currentWeekWindow();

  // The teaching team is only offered to whoever may write, and the route says
  // so with a 403 — read as "no picker" rather than as a failure.
  const [seancesResult, classesResult, subjectsResult, teamResult] = await Promise.all([
    safeServerApi<ListTimetableSuccess>(() => classroomio.timetable.$get({ query: window }, headers)),
    safeServerApi<ListLedgerClassesSuccess>(() => classroomio.assessment.classes.$get(undefined, headers)),
    safeServerApi<ListSubjectsSuccess>(() => classroomio.assessment.subjects.$get(undefined, headers)),
    safeServerApi<ListTeachingTeamSuccess>(() => classroomio.cohort.classes['teaching-team'].$get(undefined, headers))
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
    orgSlug: params.slug
  };
};
