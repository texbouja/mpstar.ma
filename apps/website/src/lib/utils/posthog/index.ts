import { PostHog } from 'posthog-node';
import { env } from '$env/dynamic/private';

/**
 * Server-side analytics for the marketing redirects are **off by default**.
 * MPStar ships no analytics project of its own: nothing leaves the server
 * unless an operator supplies their own `POSTHOG_KEY` (optionally with
 * `POSTHOG_HOST`).
 *
 * The exported `client` keeps the same `capture()` shape either way, so the
 * redirect routes stay unchanged whether or not analytics are configured.
 */
type CapturePayload = {
  distinctId: string;
  event: string;
  properties?: Record<string, unknown>;
};

const key = env.POSTHOG_KEY?.trim();
const host = env.POSTHOG_HOST?.trim() || 'https://eu.posthog.com';

const posthog = key ? new PostHog(key, { host }) : null;

export const client = {
  capture(payload: CapturePayload): void {
    posthog?.capture(payload);
  }
};
