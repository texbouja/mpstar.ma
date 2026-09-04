import { and, asc, eq } from 'drizzle-orm';

import * as schema from '@db/schema';
import { db } from '@db/drizzle';

/**
 * Query layer for the messages carried by a paper — the teacher's demande de
 * rectification and the scolarité's answer.
 */

/** One message, with the author's name resolved at read time rather than stored. */
export interface AssessmentMessageRow {
  id: string;
  assessmentId: string;
  authorProfileId: string;
  authorName: string;
  content: string;
  createdAt: string;
}

export async function listAssessmentMessages(assessmentId: string): Promise<AssessmentMessageRow[]> {
  try {
    const rows = await db
      .select({
        id: schema.assessmentMessage.id,
        assessmentId: schema.assessmentMessage.assessmentId,
        authorProfileId: schema.assessmentMessage.authorProfileId,
        authorName: schema.profile.fullname,
        content: schema.assessmentMessage.content,
        createdAt: schema.assessmentMessage.createdAt
      })
      .from(schema.assessmentMessage)
      .innerJoin(schema.profile, eq(schema.profile.id, schema.assessmentMessage.authorProfileId))
      .where(eq(schema.assessmentMessage.assessmentId, assessmentId))
      .orderBy(asc(schema.assessmentMessage.createdAt));

    return rows.map((row) => ({ ...row, authorName: row.authorName ?? '' }));
  } catch (error) {
    console.error('listAssessmentMessages error:', error);
    throw new Error('Failed to list the messages of this assessment');
  }
}

export async function createAssessmentMessage(data: {
  assessmentId: string;
  authorProfileId: string;
  content: string;
}): Promise<string | null> {
  try {
    const [row] = await db.insert(schema.assessmentMessage).values(data).returning({ id: schema.assessmentMessage.id });

    return row?.id ?? null;
  } catch (error) {
    console.error('createAssessmentMessage error:', error);
    throw new Error('Failed to post the message');
  }
}

/** Scoped lookup: a message is only ever read through the paper it hangs on. */
export async function getAssessmentMessage(
  messageId: string,
  assessmentId: string
): Promise<{ id: string; authorProfileId: string } | null> {
  try {
    const [row] = await db
      .select({
        id: schema.assessmentMessage.id,
        authorProfileId: schema.assessmentMessage.authorProfileId
      })
      .from(schema.assessmentMessage)
      .where(and(eq(schema.assessmentMessage.id, messageId), eq(schema.assessmentMessage.assessmentId, assessmentId)))
      .limit(1);

    return row ?? null;
  } catch (error) {
    console.error('getAssessmentMessage error:', error);
    throw new Error('Failed to read the message');
  }
}

export async function deleteAssessmentMessage(messageId: string): Promise<boolean> {
  try {
    const removed = await db
      .delete(schema.assessmentMessage)
      .where(eq(schema.assessmentMessage.id, messageId))
      .returning({ id: schema.assessmentMessage.id });

    return removed.length > 0;
  } catch (error) {
    console.error('deleteAssessmentMessage error:', error);
    throw new Error('Failed to delete the message');
  }
}
