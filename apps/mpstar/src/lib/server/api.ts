import { hcWithType } from '@cio/api/rpc-types';
import { env } from '$env/dynamic/private';
import { env as publicEnv } from '$env/dynamic/public';

/**
 * Typed RPC client, server-only.
 *
 * Every page renders its data during SSR, so the browser never talks to the API
 * directly — no CORS, no proxy, and auth cookies stay on this origin.
 *
 * Two clients on purpose:
 *  - `api` for anonymous reads (the public library)
 *  - `authedApi(...)` for anything behind a session, which must carry both the
 *    auth cookie and the `cio-org-id` header the API's org middlewares read.
 */
export function getApiBaseUrl(): string {
  return env.PRIVATE_SERVER_URL || publicEnv.PUBLIC_SERVER_URL || 'http://localhost:3002';
}

export const api = hcWithType(getApiBaseUrl());

export function authedApi(cookieHeader: string, organizationId: string) {
  return hcWithType(getApiBaseUrl(), {
    headers: {
      cookie: cookieHeader,
      'cio-org-id': organizationId
    }
  });
}
