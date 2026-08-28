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
export function assertVideoUploadAllowed(): void {
  if (env.ALLOW_VIDEO_UPLOAD === 'true') return;

  throw new AppError(
    'Video upload is disabled on this instance. Embed an external video instead.',
    ErrorCodes.VALIDATION_ERROR,
    403
  );
}
