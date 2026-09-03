import { ContentType, type CourseDataScope, ROLE } from '@cio/utils/constants';
import { getMarksByCourseId, type Mark } from '@cio/db/queries/mark';
import { getCourseMembers, getCourseWithRelations } from '@cio/db/queries/course';
import { buildCourseContent, type CourseContentItem } from '@api/services/course/utils';
import { AppError, ErrorCodes } from '@api/utils/errors';

export type GradebookExercise = {
  id: string;
  title: string;
  points: number;
  /** Quiz or devoir libre: the two read mixed, each line carrying its nature. */
  kind: 'quiz' | 'homework';
};

export type GradebookStudentMarks = Record<string, Record<string, string>>;

export type GradebookResponse = {
  students: Awaited<ReturnType<typeof getCourseMembers>>;
  exercises: GradebookExercise[];
  studentMarksByExerciseId: GradebookStudentMarks;
};

function buildStudentMarksByExerciseId(marks: Mark[]): GradebookStudentMarks {
  const result: GradebookStudentMarks = {};
  for (const mark of marks) {
    const { groupmemberId, exerciseId, totalPointsGotten } = mark;
    if (!groupmemberId || !exerciseId) continue;
    if (!result[groupmemberId]) result[groupmemberId] = {};
    result[groupmemberId][exerciseId] = totalPointsGotten?.toString() ?? '0';
  }
  return result;
}

function buildExercises(marks: Mark[], contentItems: CourseContentItem[]): GradebookExercise[] {
  const marksByExerciseId = new Map<string, { title: string; points: number; kind: 'quiz' | 'homework' }>();
  const exerciseOrder: string[] = [];
  for (const mark of marks) {
    const { exerciseId, exerciseTitle, exercisePoints, exerciseKind } = mark;
    if (!exerciseId) continue;
    if (!marksByExerciseId.has(exerciseId)) {
      exerciseOrder.push(exerciseId);
      marksByExerciseId.set(exerciseId, {
        title: exerciseTitle ?? '',
        points: exercisePoints ?? 0,
        kind: exerciseKind ?? 'quiz'
      });
    }
  }

  const exerciseItems = contentItems.filter((item) => item.type === ContentType.Exercise);
  if (exerciseItems.length > 0) {
    return exerciseItems.map((item) => {
      const fromMarks = marksByExerciseId.get(item.id);
      return {
        id: item.id,
        title: item.title ?? fromMarks?.title ?? '',
        points: fromMarks?.points ?? 0,
        kind: fromMarks?.kind ?? 'quiz'
      };
    });
  }

  return exerciseOrder.map((id) => {
    const fromMarks = marksByExerciseId.get(id)!;
    return {
      id,
      title: fromMarks?.title ?? '',
      points: fromMarks?.points ?? 0,
      kind: fromMarks?.kind ?? 'quiz'
    };
  });
}

/**
 * Who is reading the gradebook, and therefore which rows they get.
 *
 * `all` — a teacher or the organization's admin: the whole course.
 * `own` — a learner: their own row, and no classmate's. `groupMemberId` is the
 * course membership the marks are keyed on (`submission.submittedBy`).
 */
export type GradebookViewer = {
  scope: CourseDataScope;
  groupMemberId: string | null;
};

/**
 * Returns all data needed to render the marks gradebook: students, exercises in order, and marks per student per exercise.
 *
 * A mark belongs to the learner, their teacher and the organization's admin —
 * never to a classmate. The scope is resolved from the caller's relation to the
 * course (`courseDataScope`) and applied here, because the route cannot: a gate
 * that refused the learner would also deny them their own marks.
 */
export async function getGradebook(courseId: string, viewer: GradebookViewer): Promise<GradebookResponse> {
  if (viewer.scope === 'none') {
    throw new AppError('Not allowed to read this gradebook', ErrorCodes.UNAUTHORIZED, 403);
  }

  try {
    const [marks, members, course] = await Promise.all([
      getMarksByCourseId(courseId),
      getCourseMembers(courseId),
      getCourseWithRelations(courseId)
    ]);

    const visibleMarks = viewer.scope === 'all' ? marks : marks.filter((m) => m.groupmemberId === viewer.groupMemberId);
    const enrolled = members.filter((m) => Number(m.roleId) === ROLE.STUDENT);
    const students = viewer.scope === 'all' ? enrolled : enrolled.filter((m) => m.id === viewer.groupMemberId);

    let contentItems: CourseContentItem[] = [];
    if (course?.contentItems != null) {
      const isGrouping = course.metadata?.isContentGroupingEnabled ?? true;
      const content = buildCourseContent(course.contentItems, isGrouping);
      contentItems = content.grouped ? (content.sections ?? []).flatMap((s) => s.items ?? []) : (content.items ?? []);
    }

    // The exercise list is the course's own structure, not per-student data:
    // it is built from every mark so a learner sees the same columns as the
    // class, with only their own row filled in.
    const exercises = buildExercises(marks, contentItems);
    const studentMarksByExerciseId = buildStudentMarksByExerciseId(visibleMarks);

    return {
      students,
      exercises,
      studentMarksByExerciseId
    };
  } catch (error) {
    console.error('getGradebook error:', error);
    throw new AppError(
      error instanceof Error ? error.message : 'Failed to get gradebook',
      ErrorCodes.INTERNAL_ERROR,
      500
    );
  }
}
