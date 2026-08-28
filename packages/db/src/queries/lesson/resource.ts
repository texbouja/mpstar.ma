import { asc, eq } from 'drizzle-orm';

import { db } from '../../index';
import { lessonResource } from '../../schema';

export type LessonResourceRow = typeof lessonResource.$inferSelect;

export async function listLessonResources(lessonId: string): Promise<LessonResourceRow[]> {
  try {
    return await db
      .select()
      .from(lessonResource)
      .where(eq(lessonResource.lessonId, lessonId))
      .orderBy(asc(lessonResource.position), asc(lessonResource.createdAt));
  } catch (error) {
    console.error('listLessonResources error:', error);
    throw new Error('Failed to list lesson resources');
  }
}

export async function getLessonResource(resourceId: string): Promise<LessonResourceRow | null> {
  try {
    const [row] = await db.select().from(lessonResource).where(eq(lessonResource.id, resourceId)).limit(1);

    return row ?? null;
  } catch (error) {
    console.error('getLessonResource error:', error);
    throw new Error('Failed to get lesson resource');
  }
}

export async function createLessonResource(
  data: typeof lessonResource.$inferInsert
): Promise<LessonResourceRow | null> {
  try {
    const [row] = await db.insert(lessonResource).values(data).returning();

    return row ?? null;
  } catch (error) {
    console.error('createLessonResource error:', error);
    throw new Error('Failed to create lesson resource');
  }
}

export async function deleteLessonResource(resourceId: string): Promise<boolean> {
  try {
    const deleted = await db.delete(lessonResource).where(eq(lessonResource.id, resourceId)).returning();

    return deleted.length > 0;
  } catch (error) {
    console.error('deleteLessonResource error:', error);
    throw new Error('Failed to delete lesson resource');
  }
}
