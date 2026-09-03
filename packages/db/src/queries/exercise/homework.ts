import * as schema from '@db/schema';

import { and, eq } from 'drizzle-orm';

import { db, type DbOrTxClient } from '@db/drizzle';

/** The deadline granted to one learner on one exercise, or null. */
export async function getExerciseExtension(
  exerciseId: string,
  profileId: string
): Promise<{ extendedUntil: string } | null> {
  try {
    const [row] = await db
      .select({ extendedUntil: schema.exerciseExtension.extendedUntil })
      .from(schema.exerciseExtension)
      .where(
        and(eq(schema.exerciseExtension.exerciseId, exerciseId), eq(schema.exerciseExtension.profileId, profileId))
      )
      .limit(1);

    return row ?? null;
  } catch (error) {
    console.error('getExerciseExtension error:', error);
    throw new Error(`Failed to read exercise extension: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/** Every extension granted on one exercise, for the teacher's list. */
export async function listExerciseExtensions(exerciseId: string) {
  try {
    return await db
      .select({
        profileId: schema.exerciseExtension.profileId,
        extendedUntil: schema.exerciseExtension.extendedUntil,
        grantedAt: schema.exerciseExtension.grantedAt
      })
      .from(schema.exerciseExtension)
      .where(eq(schema.exerciseExtension.exerciseId, exerciseId));
  } catch (error) {
    console.error('listExerciseExtensions error:', error);
    throw new Error(`Failed to list exercise extensions: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/** Granting again replaces the row: an extension does not stack. */
export async function upsertExerciseExtension(
  values: { exerciseId: string; profileId: string; extendedUntil: string; grantedByProfileId: string },
  dbClient: DbOrTxClient = db
) {
  try {
    const [row] = await dbClient
      .insert(schema.exerciseExtension)
      .values(values)
      .onConflictDoUpdate({
        target: [schema.exerciseExtension.exerciseId, schema.exerciseExtension.profileId],
        set: { extendedUntil: values.extendedUntil, grantedByProfileId: values.grantedByProfileId }
      })
      .returning();

    return row ?? null;
  } catch (error) {
    console.error('upsertExerciseExtension error:', error);
    throw new Error(`Failed to grant exercise extension: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

export async function deleteExerciseExtension(exerciseId: string, profileId: string) {
  try {
    const [row] = await db
      .delete(schema.exerciseExtension)
      .where(
        and(eq(schema.exerciseExtension.exerciseId, exerciseId), eq(schema.exerciseExtension.profileId, profileId))
      )
      .returning();

    return row ?? null;
  } catch (error) {
    console.error('deleteExerciseExtension error:', error);
    throw new Error(`Failed to revoke exercise extension: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/** Writes the mark, the appreciation and the annotated copy in one statement. */
export async function updateSubmissionFeedback(
  submissionId: string,
  values: {
    total?: number | null;
    feedback?: string | null;
    feedbackFile?: { fileKey: string; fileName: string; mimeType?: string; size?: number } | null;
  }
) {
  try {
    const [row] = await db
      .update(schema.submission)
      .set({ ...values, updatedAt: new Date().toISOString() })
      .where(eq(schema.submission.id, submissionId))
      .returning();

    return row ?? null;
  } catch (error) {
    console.error('updateSubmissionFeedback error:', error);
    throw new Error(`Failed to write submission feedback: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}
