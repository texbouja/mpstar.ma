import { dev } from '$app/environment';
import { env } from '$env/dynamic/public';
import { PUBLIC_IS_SELFHOSTED } from '$env/static/public';
import { get } from 'svelte/store';
import { globalStore } from '$lib/utils/store/app';

/**
 * The UserJot feedback widget is **off by default**. MPStar ships no UserJot
 * workspace of its own: the SDK is only loaded when an operator supplies their
 * own `PUBLIC_USERJOT_APP_ID`.
 */
const getAppId = () => env.PUBLIC_USERJOT_APP_ID?.trim() || '';

let isInitialized = false;

function isWidgetAllowed(): boolean {
  if (!getAppId()) return false;
  if (dev) return false;
  if (PUBLIC_IS_SELFHOSTED === 'true') return false;
  if (get(globalStore).isOrgSite) return false;

  return true;
}

function ensureSdkLoaded(): void {
  if (window.uj) return;

  window.$ujq = window.$ujq || [];
  window.uj =
    window.uj ||
    (new Proxy({} as Window['uj'], {
      get:
        (_, prop) =>
        (...args: unknown[]) =>
          window.$ujq.push([prop, ...args])
    }) as Window['uj']);

  const script = document.createElement('script');
  script.type = 'module';
  script.async = true;
  script.src = 'https://cdn.userjot.com/sdk/v2/uj.js';
  // Browsers hide the nonce attribute in the DOM; read via the IDL property.
  const nonceSource = document.querySelector('script[nonce]') as HTMLScriptElement | null;
  const nonce = nonceSource?.nonce || nonceSource?.getAttribute('nonce');
  if (nonce) script.setAttribute('nonce', nonce);
  document.head.appendChild(script);
}

export function initUserJot(): void {
  if (isInitialized) return;
  if (!isWidgetAllowed()) return;

  ensureSdkLoaded();

  window.uj.init(getAppId(), {
    trigger: 'custom',
    position: 'right',
    theme: 'auto'
  });

  isInitialized = true;
}

type UserJotIdentity = {
  id: string;
  email?: string;
  fullname?: string | null;
  avatarUrl?: string | null;
};

export function identifyUserJotUser({ id, email, fullname, avatarUrl }: UserJotIdentity): void {
  if (!isWidgetAllowed()) return;

  ensureSdkLoaded();

  const [firstName, ...rest] = (fullname ?? '').trim().split(/\s+/);
  const lastName = rest.join(' ');

  window.uj.identify({
    id,
    email,
    firstName: firstName || undefined,
    lastName: lastName || undefined,
    avatar: avatarUrl ?? undefined
  });
}

export function clearUserJotUser(): void {
  if (!isWidgetAllowed()) return;

  ensureSdkLoaded();

  window.uj.identify(null);
}

export type UserJotWidgetSection = 'feedback' | 'roadmap' | 'updates';

export function showUserJotWidget(section: UserJotWidgetSection): void {
  if (!isWidgetAllowed()) return;

  ensureSdkLoaded();

  window.uj.showWidget({ section });
}
