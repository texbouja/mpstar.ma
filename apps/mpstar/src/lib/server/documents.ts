import type { authedApi } from '$lib/server/api';

type Api = ReturnType<typeof authedApi>;

export type LessonDocument = {
  type: string;
  name: string;
  link: string;
  size?: number;
  key: string;
  assetId?: string;
};

/**
 * Attaching a file to a lesson is a four-step chain, and each step exists for a
 * reason worth stating:
 *
 *   1. presign  — the API hands back a one-shot PUT URL plus a durable `fileKey`
 *   2. PUT      — the bytes go to object storage
 *   3. register — an `asset` row so the org's media library knows the file exists
 *   4. attach   — the document lands in `lesson.documents`
 *
 * The upload runs **server-side** rather than from the browser. The dashboard
 * PUTs directly from the client, which is faster for large files but needs CORS
 * on the bucket and JavaScript in the page. MPStar renders every page on the
 * server and never lets the browser talk to the API, so routing the bytes
 * through this process keeps that invariant and keeps the form working without
 * JavaScript. Course documents are lecture notes and papers, not video.
 */
const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024;

export type UploadOutcome = { document: LessonDocument } | { errorKey: 'tooLarge' | 'uploadFailed' };

export async function uploadLessonDocument(
  api: Api,
  { lessonId, file, position }: { lessonId: string; file: File; position: number }
): Promise<UploadOutcome> {
  if (file.size > MAX_DOCUMENT_BYTES) return { errorKey: 'tooLarge' };

  const fileType = file.type || 'application/octet-stream';

  const presignRes = await api.course.presign.document.upload.$post({
    json: { fileName: file.name, fileType, fileSize: file.size }
  });

  if (!presignRes.ok) return { errorKey: 'uploadFailed' };

  const presign = await presignRes.json();
  if (!presign.success) return { errorKey: 'uploadFailed' };

  const stored = await fetch(presign.url, {
    method: 'PUT',
    headers: { 'content-type': fileType },
    body: await file.arrayBuffer()
  });

  if (!stored.ok) return { errorKey: 'uploadFailed' };

  const fileKey = presign.fileKey;
  const linksByKey = await presignDocumentLinks(api, [fileKey]);
  const link = linksByKey[fileKey] ?? '';

  // The asset row is bookkeeping, not the document itself: if it fails the file
  // is already stored and readable, so the attachment still goes through.
  const assetId = await registerDocumentAsset(api, {
    lessonId,
    position,
    fileKey,
    link,
    file,
    fileType
  });

  const document: LessonDocument = {
    type: fileType,
    name: file.name,
    link,
    size: file.size,
    key: fileKey,
    ...(assetId ? { assetId } : {})
  };

  return { document };
}

async function registerDocumentAsset(
  api: Api,
  params: {
    lessonId: string;
    position: number;
    fileKey: string;
    link: string;
    file: File;
    fileType: string;
  }
): Promise<string | undefined> {
  const createdAt = new Date().toISOString();

  const assetRes = await api.organization.assets.$post({
    json: {
      kind: 'document',
      provider: 'upload',
      storageProvider: 's3',
      storageKey: params.fileKey,
      sourceUrl: params.link,
      mimeType: params.fileType,
      byteSize: params.file.size,
      title: params.file.name,
      isExternal: false,
      metadata: { fileName: params.file.name, createdAt }
    }
  });

  if (!assetRes.ok) return undefined;

  const payload = await assetRes.json();
  if (!payload.success) return undefined;

  const assetId = payload.data?.id;
  if (!assetId) return undefined;

  await api.organization.assets[':assetId'].attach.$post({
    param: { assetId },
    json: {
      targetType: 'lesson',
      targetId: params.lessonId,
      slotType: 'lesson_document',
      position: params.position
    }
  });

  return assetId;
}

/**
 * `link` in a stored document is a presigned URL, and presigned URLs expire —
 * so it is only ever a fallback. The durable identifier is `key`, and every
 * render re-signs from it. A document saved last term must still download today.
 */
export async function presignDocumentLinks(api: Api, keys: string[]): Promise<Record<string, string>> {
  if (keys.length === 0) return {};

  const response = await api.course.presign.document.download.$post({ json: { keys } });
  if (!response.ok) return {};

  const payload = await response.json();

  return payload.success ? (payload.urls ?? {}) : {};
}
