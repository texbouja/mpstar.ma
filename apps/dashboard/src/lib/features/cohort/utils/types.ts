import { classroomio, type InferResponseType } from '$lib/utils/services/api';

type CohortListResponse = InferResponseType<typeof classroomio.cohort.$get>;
type CohortListSuccess = Extract<CohortListResponse, { success: true }>;
export type Cohort = CohortListSuccess['data'][number];

type CohortResponse = InferResponseType<(typeof classroomio.cohort)[':cohortId']['$get']>;
type CohortSuccess = Extract<CohortResponse, { success: true }>;
export type CohortDetail = CohortSuccess['data'];

type CohortMembersResponse = InferResponseType<(typeof classroomio.cohort)[':cohortId']['members']['$get']>;
type CohortMembersSuccess = Extract<CohortMembersResponse, { success: true }>;
export type CohortMember = CohortMembersSuccess['data'][number];

type CohortCoursesResponse = InferResponseType<(typeof classroomio.cohort)[':cohortId']['courses']['$get']>;
type CohortCoursesSuccess = Extract<CohortCoursesResponse, { success: true }>;
export type CohortCourse = CohortCoursesSuccess['data'][number];

export type ListCohortNewsfeedRequest = (typeof classroomio.cohort)[':cohortId']['newsfeed']['$get'];
type ListCohortNewsfeedResponse = InferResponseType<ListCohortNewsfeedRequest>;
type ListCohortNewsfeedSuccess = Extract<ListCohortNewsfeedResponse, { success: true }>;
export type CohortNewsfeed = ListCohortNewsfeedSuccess['data'];
export type ListCohortNewsfeed = CohortNewsfeed['items'];
export type CohortNewsfeedItem = ListCohortNewsfeed[number];

export type CreateCohortNewsfeedRequest = (typeof classroomio.cohort)[':cohortId']['newsfeed']['$post'];
export type UpdateCohortNewsfeedRequest = (typeof classroomio.cohort)[':cohortId']['newsfeed'][':feedId']['$put'];
export type ReactToCohortNewsfeedRequest =
  (typeof classroomio.cohort)[':cohortId']['newsfeed'][':feedId']['react']['$put'];
export type DeleteCohortNewsfeedRequest = (typeof classroomio.cohort)[':cohortId']['newsfeed'][':feedId']['$delete'];

export type GetCohortNewsfeedCommentsRequest =
  (typeof classroomio.cohort)[':cohortId']['newsfeed'][':feedId']['comments']['$get'];
type GetCohortNewsfeedCommentsResponse = InferResponseType<GetCohortNewsfeedCommentsRequest>;
type GetCohortNewsfeedCommentsSuccess = Extract<GetCohortNewsfeedCommentsResponse, { success: true }>;
export type CohortNewsfeedCommentsResponse = GetCohortNewsfeedCommentsSuccess['data'];
export type CohortNewsfeedComment = CohortNewsfeedCommentsResponse[number];

export type CreateCohortNewsfeedCommentRequest =
  (typeof classroomio.cohort)[':cohortId']['newsfeed'][':feedId']['comment']['$post'];
export type DeleteCohortNewsfeedCommentRequest =
  (typeof classroomio.cohort)[':cohortId']['newsfeed'][':feedId']['comment'][':commentId']['$delete'];

// ─── Goals ───────────────────────────────────────────────────────────────────

export type ListCohortGoalsRequest = (typeof classroomio.cohort)[':cohortId']['goals']['$get'];
type ListCohortGoalsResponse = InferResponseType<ListCohortGoalsRequest>;
type ListCohortGoalsSuccess = Extract<ListCohortGoalsResponse, { success: true }>;
export type CohortGoal = ListCohortGoalsSuccess['data'][number];
export type CohortGoalStatusCounts = CohortGoal['statusCounts'];

export type CreateCohortGoalRequest = (typeof classroomio.cohort)[':cohortId']['goals']['$post'];
export type UpdateCohortGoalRequest = (typeof classroomio.cohort)[':cohortId']['goals'][':goalId']['$put'];
export type DeleteCohortGoalRequest = (typeof classroomio.cohort)[':cohortId']['goals'][':goalId']['$delete'];

export type MyGoalsRequest = typeof classroomio.cohort.my.goals.$get;
type MyGoalsResponse = InferResponseType<MyGoalsRequest>;
type MyGoalsSuccess = Extract<MyGoalsResponse, { success: true }>;
export type MyGoalAssignment = MyGoalsSuccess['data'][number];

export type GoalsOverviewRequest = typeof classroomio.cohort.goals.overview.$get;
type GoalsOverviewResponse = InferResponseType<GoalsOverviewRequest>;
type GoalsOverviewSuccess = Extract<GoalsOverviewResponse, { success: true }>;
export type GoalsOverview = GoalsOverviewSuccess['data'];
export type GoalsOverviewRow = GoalsOverview['goals'][number];

/**
 * The classes — the cohorts bearing a niveau, read through their own routes.
 * A class is not a second cohort management: what these types carry is the list,
 * the roster, and nothing about courses, newsfeed or goals.
 */
export type ListClassesRequest = typeof classroomio.cohort.classes.$get;
export type ListClassesSuccess = Extract<InferResponseType<ListClassesRequest>, { success: true }>;
export type ListClassesData = ListClassesSuccess['data'];
export type ClassItem = ListClassesData[number];

export type GetClassRequest = (typeof classroomio.cohort.classes)[':cohortId']['$get'];
type GetClassSuccess = Extract<InferResponseType<GetClassRequest>, { success: true }>;
export type ClassDetail = GetClassSuccess['data'];
export type ClassStudent = ClassDetail['students'][number];

export type AddClassStudentsRequest = (typeof classroomio.cohort.classes)[':cohortId']['students']['$post'];

export type ListClassTeachersRequest = (typeof classroomio.cohort.classes)[':cohortId']['teachers']['$get'];
type ListClassTeachersSuccess = Extract<InferResponseType<ListClassTeachersRequest>, { success: true }>;
/** One teaching assignment: a subject, and who holds it in this class. */
export type ClassTeacher = ListClassTeachersSuccess['data'][number];

export type AssignClassTeacherRequest = (typeof classroomio.cohort.classes)[':cohortId']['teachers']['$post'];
export type RemoveClassTeacherRequest =
  (typeof classroomio.cohort.classes)[':cohortId']['teachers'][':assignmentId']['$delete'];

export type ListTeachingTeamRequest = (typeof classroomio.cohort.classes)['teaching-team']['$get'];
type ListTeachingTeamSuccess = Extract<InferResponseType<ListTeachingTeamRequest>, { success: true }>;
/** A member of the teaching team, as the assignment picker offers them. */
export type TeachingProfile = ListTeachingTeamSuccess['data'][number];
export type RemoveClassStudentRequest =
  (typeof classroomio.cohort.classes)[':cohortId']['students'][':profileId']['$delete'];
