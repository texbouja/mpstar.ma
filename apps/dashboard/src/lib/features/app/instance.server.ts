import type { InstanceCapabilities } from './types';
import { classroomio } from '$lib/utils/services/api';
import { safeServerApi } from '$lib/utils/services/api/server';

/**
 * Everything the instance permits, read once per request on the server.
 *
 * The login page needs this before a session exists — it decides whether to
 * offer Google sign-in at all — so it cannot ride the account payload the way
 * the authenticated screens do. Both come from the same API reading.
 */
export const DISABLED_INSTANCE_CAPABILITIES: InstanceCapabilities = {
  allowVideoUpload: false,
  googleAuthEnabled: false,
  aiAssistantEnabled: false,
  unsplashEnabled: false
};

export async function getInstanceCapabilities(): Promise<InstanceCapabilities> {
  const result = await safeServerApi<{ success: true; data: InstanceCapabilities }>(() => classroomio.instance.$get());

  if (!result.ok) {
    console.error('Error fetching instance capabilities (server):', result);

    // An unreachable API must not light up buttons whose backing we cannot
    // confirm. Off is the safe reading.
    return DISABLED_INSTANCE_CAPABILITIES;
  }

  return result.body.data;
}
