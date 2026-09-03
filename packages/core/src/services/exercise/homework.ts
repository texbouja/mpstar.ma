import { AppError, ErrorCodes } from '@cio/utils/errors';
import { QUESTION_TYPE } from '@cio/utils/validation/constants';
import type { THomeworkCreate } from '@cio/utils/validation/exercise';
import { createExercises, createQuestions, getExerciseById, getExerciseExtension } from '@cio/db/queries/exercise';
import { resolveItemSlug } from '../course/slug';

/**
 * A devoir libre is an `exercise` in the schema and stops being one on screen.
 *
 * Creating it publishes a statement and opens a single FILE_UPLOAD question,
 * which is never shown: not as "question 1 of 1" to the learner, not in the
 * question editor to the teacher. The mark is out of 20, carried by that
 * question's points so the gradebook reads it like any other line.
 *
 * See prd/espace-de-cours/plan-execution.md § Lot B.
 */

/** The mark a devoir libre is out of. Local on purpose: the ledger's own bound
 * (`MAX_ASSESSMENT_VALUE`) belongs to the school register, and the two have no
 * reason to move together. */
export const HOMEWORK_QUESTION_POINTS = 20;

export async function createHomework(courseId: string, data: THomeworkCreate) {
  try {
    const slug = await resolveItemSlug({ courseId, title: data.title, requestedSlug: data.slug });

    const exerciseData = {
      title: data.title,
      description: data.description ?? null,
      lessonId: data.lessonId || null,
      courseId,
      sectionId: data.sectionId || null,
      order: data.order ?? null,
      dueBy: data.dueBy || null,
      enforceDueBy: data.enforceDueBy ?? false,
      kind: 'homework' as const,
      statement: data.statement ?? null,
      // A devoir libre is handed in once; a second hand-in replaces nothing.
      allowMultipleAttempts: false,
      slug
    };

    const [exercise] = await createExercises([exerciseData]);
    if (!exercise) {
      throw new AppError('Failed to create homework', ErrorCodes.INTERNAL_ERROR, 500);
    }

    await createQuestions([
      {
        exerciseId: exercise.id,
        title: data.title,
        questionTypeId: QUESTION_TYPE.FILE_UPLOAD,
        points: HOMEWORK_QUESTION_POINTS,
        order: 1,
        settings: {}
      }
    ]);

    return exercise;
  } catch (error) {
    console.error('createHomework error:', error);
    if (error instanceof AppError) throw error;

    throw new AppError('Failed to create homework', ErrorCodes.INTERNAL_ERROR, 500);
  }
}

/**
 * Whether this learner may still hand in, and until when.
 *
 * The closure is an option the teacher switches on, so an exercise without it
 * never refuses anything — the deadline only labels a late hand-in. An
 * extension replaces the deadline for one learner and nobody else.
 */
export async function resolveHomeworkDeadline(
  exerciseId: string,
  profileId: string
): Promise<{ closed: boolean; effectiveDueBy: string | null }> {
  const exercise = await getExerciseById(exerciseId);

  if (!exercise || !exercise.enforceDueBy || !exercise.dueBy) {
    return { closed: false, effectiveDueBy: exercise?.dueBy ?? null };
  }

  const extension = await getExerciseExtension(exerciseId, profileId);
  const effectiveDueBy = extension?.extendedUntil ?? exercise.dueBy;

  return { closed: Date.now() > new Date(effectiveDueBy).getTime(), effectiveDueBy };
}
