import { afterEach, describe, expect, it } from 'vitest';

import { AppError } from '@api/utils/errors';
import { assertVideoUploadAllowed, isVideoUploadAllowed } from '@api/utils/video-upload';
import { env } from '@cio/core/config/env';

/**
 * The guard defaults to *refusing*. A flag that had to be set to disable
 * uploads would silently allow them on any instance that forgot it — which is
 * every instance, eventually.
 */
const original = env.ALLOW_VIDEO_UPLOAD;

afterEach(() => {
  env.ALLOW_VIDEO_UPLOAD = original;
});

describe('assertVideoUploadAllowed', () => {
  it('refuses when the flag is unset', () => {
    env.ALLOW_VIDEO_UPLOAD = undefined;

    expect(() => assertVideoUploadAllowed()).toThrow(AppError);
  });

  it('refuses anything that is not exactly "true"', () => {
    for (const value of ['false', 'TRUE', '1', 'yes', '']) {
      env.ALLOW_VIDEO_UPLOAD = value;

      expect(() => assertVideoUploadAllowed(), `value: ${value}`).toThrow(AppError);
    }
  });

  it('answers 403, not 500 — it is a policy, not a fault', () => {
    env.ALLOW_VIDEO_UPLOAD = undefined;

    try {
      assertVideoUploadAllowed();
      expect.unreachable();
    } catch (error) {
      expect((error as AppError).statusCode).toBe(403);
    }
  });

  it('allows when explicitly enabled', () => {
    env.ALLOW_VIDEO_UPLOAD = 'true';

    expect(() => assertVideoUploadAllowed()).not.toThrow();
  });
});

describe('isVideoUploadAllowed', () => {
  it('agrees with the guard, so the dashboard cannot offer what the API refuses', () => {
    for (const value of [undefined, '', 'false', 'TRUE', '1', 'yes']) {
      env.ALLOW_VIDEO_UPLOAD = value;

      expect(isVideoUploadAllowed(), `value: ${value}`).toBe(false);
      expect(() => assertVideoUploadAllowed(), `value: ${value}`).toThrow(AppError);
    }

    env.ALLOW_VIDEO_UPLOAD = 'true';

    expect(isVideoUploadAllowed()).toBe(true);
    expect(() => assertVideoUploadAllowed()).not.toThrow();
  });
});
