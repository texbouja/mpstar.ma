import type { InstanceCapabilities } from './types';

/**
 * What the instance permits, as the API reports it.
 *
 * The value is never read from a `PUBLIC_*` build variable on purpose: the API
 * owns the flag, and a copy baked into the dashboard bundle at build time is a
 * second truth that drifts the first time someone changes one of the two.
 */
class InstanceCapabilitiesStore {
  allowVideoUpload = $state(false);

  syncFromAccount(instance?: InstanceCapabilities) {
    this.allowVideoUpload = instance?.allowVideoUpload === true;
  }

  reset() {
    this.allowVideoUpload = false;
  }
}

export const instanceCapabilities = new InstanceCapabilitiesStore();
