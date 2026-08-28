import { dev } from '$app/environment';
import { env } from '$env/dynamic/public';
import { licenseApi } from '$features/license/api/license.svelte';

/**
 * Umami analytics are **off by default**. MPStar ships no Umami instance of its
 * own: the script is only injected when an operator points
 * `PUBLIC_UMAMI_WEBSITE_ID` and `PUBLIC_UMAMI_SCRIPT_URL` at their own server.
 */
export const initUmami = (): void => {
  const websiteId = env.PUBLIC_UMAMI_WEBSITE_ID?.trim();
  const scriptUrl = env.PUBLIC_UMAMI_SCRIPT_URL?.trim();

  if (!websiteId || !scriptUrl) return;
  if (dev || licenseApi.hasAccess('no-tracking')) return;

  const script = document.createElement('script');
  script.defer = true;
  script.src = scriptUrl;
  script.dataset.websiteId = websiteId;
  const nonce = document.querySelector('script[nonce]')?.getAttribute('nonce');
  if (nonce) script.setAttribute('nonce', nonce);
  document.head.appendChild(script);
};
