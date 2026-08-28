import { dev } from '$app/environment';
import { env } from '$env/dynamic/public';
import { licenseApi } from '$features/license/api/license.svelte';
import posthog from 'posthog-js';

/**
 * Product analytics are **off by default**. MPStar ships no analytics project of
 * its own: nothing is sent anywhere unless an operator supplies their own
 * PostHog credentials via `PUBLIC_POSTHOG_KEY` (and optionally
 * `PUBLIC_POSTHOG_API_HOST` / `PUBLIC_POSTHOG_UI_HOST`).
 *
 * Read through `$env/dynamic/public` rather than `$env/static/public` so a
 * pre-built Docker image stays configurable at run time.
 */
const getPosthogKey = () => env.PUBLIC_POSTHOG_KEY?.trim() || '';

const hasNoTracking = () => licenseApi.hasAccess('no-tracking');

const isEnabled = () => Boolean(getPosthogKey()) && !dev && !hasNoTracking();

export const capturePosthogEvent = (event: string, properties?: Record<string, unknown>): void => {
  if (!isEnabled()) return;

  posthog.capture(event, properties);
};

export const identifyPosthogUser = (id: string, properties?: Record<string, unknown>): void => {
  if (!isEnabled()) return;

  posthog.identify(id, properties);
};

export type PosthogBootstrapUser = {
  id: string;
  email?: string | null;
  name?: string | null;
};

/**
 * When `user` is supplied, PostHog initializes as the identified user from its
 * very first event. Without bootstrap the first pageview / autocapture frames /
 * session-replay attribute to a fresh anonymous UUID and the later `identify`
 * call only aliases — session replays and initial events stay on the anon person.
 * The follow-up `setPersonProperties` attaches email/name in the same tick so
 * autocapture events fire with the user's properties already on the person.
 */
export const initPosthog = (user?: PosthogBootstrapUser): void => {
  if (!isEnabled()) return;

  const apiHost = env.PUBLIC_POSTHOG_API_HOST?.trim() || `${window.location.origin}/ingest`;
  const uiHost = env.PUBLIC_POSTHOG_UI_HOST?.trim() || 'https://eu.posthog.com';

  posthog.init(getPosthogKey(), {
    // Default routes PostHog through our own origin so the cookie is first-party
    // and doesn't trigger the Lighthouse "third-party cookie" deduction. That
    // needs a reverse proxy on /ingest; point PUBLIC_POSTHOG_API_HOST straight
    // at PostHog when there is none.
    api_host: apiHost,
    ui_host: uiHost,
    ...(user && {
      bootstrap: { distinctID: user.id, isIdentifiedID: true }
    })
  });

  if (user) {
    posthog.setPersonProperties({
      ...(user.email && { email: user.email }),
      ...(user.name && { name: user.name })
    });
  }
};
