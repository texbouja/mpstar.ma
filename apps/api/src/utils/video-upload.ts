import { AppError, ErrorCodes } from '@api/utils/errors';

import { env } from '@cio/core/config/env';

/**
 * Video upload is refused unless `ALLOW_VIDEO_UPLOAD=true`.
 *
 * The guard sits on the API rather than in the dashboard because the presign
 * route is where the cost is actually committed: without a presigned URL no
 * bytes ever reach storage, and a hidden button in the UI is not a limit.
 *
 * Embedding an external video is untouched — those assets carry `isExternal`
 * and no storage key, so they never enqueue a media job (see
 * `createAssetService` in `@cio/core/services/assets`).
 */
/**
 * The single reading of the flag. The guard below and the capability reported
 * to the dashboard both go through it, so the button a teacher sees and the
 * answer the presign route gives can never disagree.
 */
export function isVideoUploadAllowed(): boolean {
  return env.ALLOW_VIDEO_UPLOAD === 'true';
}

export function assertVideoUploadAllowed(): void {
  if (isVideoUploadAllowed()) return;

  throw new AppError(
    'Video upload is disabled on this instance. Embed an external video instead.',
    ErrorCodes.VALIDATION_ERROR,
    403
  );
}
