import type { TNewSeanceAttachment, TSeanceAttachment } from '@db/types';
import { and, asc, eq } from 'drizzle-orm';

import * as schema from '@db/schema';
import { db } from '@db/drizzle';

/**
 * Ce qu'on dépose sur une séance : un sujet, un corrigé, un lien.
 *
 * Aucune règle ici — la garde qui détache la séance et celle qui décide qui
 * peut voir vivent dans le service.
 */

/** Une pièce jointe telle que la liste la montre. */
export interface SeanceAttachmentRow {
  id: string;
  seanceId: string;
  kind: string;
  url: string | null;
  title: string;
  position: number;
  byteSize: number | null;
  mimeType: string | null;
  authorName: string | null;
}

export async function listSeanceAttachments(seanceId: string): Promise<SeanceAttachmentRow[]> {
  try {
    return await db
      .select({
        id: schema.seanceAttachment.id,
        seanceId: schema.seanceAttachment.seanceId,
        kind: schema.seanceAttachment.kind,
        url: schema.seanceAttachment.url,
        title: schema.seanceAttachment.title,
        position: schema.seanceAttachment.position,
        byteSize: schema.seanceAttachment.byteSize,
        mimeType: schema.seanceAttachment.mimeType,
        authorName: schema.profile.fullname
      })
      .from(schema.seanceAttachment)
      .leftJoin(schema.profile, eq(schema.profile.id, schema.seanceAttachment.createdByProfileId))
      .where(eq(schema.seanceAttachment.seanceId, seanceId))
      .orderBy(asc(schema.seanceAttachment.position), asc(schema.seanceAttachment.createdAt));
  } catch (error) {
    console.error('listSeanceAttachments error:', error);
    throw new Error('Failed to list what is attached to this séance');
  }
}

export async function createSeanceAttachment(data: TNewSeanceAttachment): Promise<TSeanceAttachment | null> {
  try {
    const [row] = await db.insert(schema.seanceAttachment).values(data).returning();

    return row ?? null;
  } catch (error) {
    console.error('createSeanceAttachment error:', error);
    throw new Error('Failed to attach this to the séance');
  }
}

/** Lue avant de supprimer : c'est elle qui dit à quelle séance la pièce appartient. */
export async function getSeanceAttachment(attachmentId: string): Promise<TSeanceAttachment | null> {
  try {
    const [row] = await db
      .select()
      .from(schema.seanceAttachment)
      .where(eq(schema.seanceAttachment.id, attachmentId))
      .limit(1);

    return row ?? null;
  } catch (error) {
    console.error('getSeanceAttachment error:', error);
    throw new Error('Failed to read this attachment');
  }
}

/**
 * Retire une pièce jointe.
 *
 * Le fichier de `assets` **reste** : il peut avoir été déposé ailleurs, et
 * détruire l'objet stocké parce qu'un lien vers lui disparaît serait supprimer
 * ce qu'on ne possède pas seul.
 */
export async function deleteSeanceAttachment(attachmentId: string, seanceId: string): Promise<boolean> {
  try {
    const removed = await db
      .delete(schema.seanceAttachment)
      .where(and(eq(schema.seanceAttachment.id, attachmentId), eq(schema.seanceAttachment.seanceId, seanceId)))
      .returning({ id: schema.seanceAttachment.id });

    return removed.length > 0;
  } catch (error) {
    console.error('deleteSeanceAttachment error:', error);
    throw new Error('Failed to remove this attachment');
  }
}
