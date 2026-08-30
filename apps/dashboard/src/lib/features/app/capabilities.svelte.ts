import type { InstanceCapabilities } from './types';

/**
 * What the instance permits, as the API reports it.
 *
 * The values are never read from a `PUBLIC_*` build variable on purpose: the
 * API owns the flags, and a copy baked into the dashboard bundle at build time
 * is a second truth that drifts the first time someone changes one of the two.
 *
 * Fed from the root layout on every request — including the login page, which
 * has no session — and again from the account payload once signed in. Both
 * carry the same object from the same API reading.
 */
class InstanceCapabilitiesStore {
  allowVideoUpload = $state(false);
  googleAuthEnabled = $state(false);
  aiAssistantEnabled = $state(false);
  unsplashEnabled = $state(false);

  syncFromInstance(instance?: InstanceCapabilities) {
    this.allowVideoUpload = instance?.allowVideoUpload === true;
    this.googleAuthEnabled = instance?.googleAuthEnabled === true;
    this.aiAssistantEnabled = instance?.aiAssistantEnabled === true;
    this.unsplashEnabled = instance?.unsplashEnabled === true;
  }

  reset() {
    this.allowVideoUpload = false;
    this.googleAuthEnabled = false;
    this.aiAssistantEnabled = false;
    this.unsplashEnabled = false;
  }
}

export const instanceCapabilities = new InstanceCapabilitiesStore();
