import { env } from '@cio/core/config/env';
import { isVideoUploadAllowed } from '@api/utils/video-upload';
import { pickAnyConfiguredProvider } from '@cio/ai-assistant/providers';

/**
 * What this deployment can actually do, as opposed to what an account is
 * licensed for.
 *
 * Every flag here answers the same question: is the thing behind this button
 * configured on *this* instance? A screen that offers an action the server
 * will refuse is worse than one that never offered it — the teacher waits,
 * gets nothing, and has no way to know why. So the API reads its own
 * environment once, here, and both the guard and the UI follow that reading.
 *
 * None of these is a secret: each says only whether a credential exists, never
 * its value, which is why the route serving them needs no session.
 */
export type InstanceCapabilities = {
  /** Lesson video upload — a policy, not a credential. See `video-upload.ts`. */
  allowVideoUpload: boolean;
  /** Google sign-in: both halves of the OAuth client must be present. */
  googleAuthEnabled: boolean;
  /** AI assistant and tutor: at least one provider key is set. */
  aiAssistantEnabled: boolean;
  /** Unsplash image search in the media picker. */
  unsplashEnabled: boolean;
};

export function getInstanceCapabilities(): InstanceCapabilities {
  const googleAuthEnabled = Boolean(env.GOOGLE_CLIENT_ID?.trim() && env.GOOGLE_CLIENT_SECRET?.trim());
  const aiAssistantEnabled = pickAnyConfiguredProvider() !== null;
  const unsplashEnabled = Boolean(env.UNSPLASH_API_KEY?.trim());

  return {
    allowVideoUpload: isVideoUploadAllowed(),
    googleAuthEnabled,
    aiAssistantEnabled,
    unsplashEnabled
  };
}
