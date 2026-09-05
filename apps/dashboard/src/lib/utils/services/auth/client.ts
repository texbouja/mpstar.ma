import { createAuthClient } from 'better-auth/svelte';
import { env } from '$env/dynamic/public';
import { ssoClient } from '@better-auth/sso/client';
import { dev } from '$app/environment';

// Browser baseURL depends on deployment shape:
//
//   - Self-hosted: browser auth calls stay on the dashboard origin at
//     `/api/auth/*`; hooks.server.ts forwards them to the API over
//     PRIVATE_SERVER_URL.
//
//   - Cloud (multi-tenant): same-origin via the Cloudflare Worker so
//     auth cookies stay host-only on whichever tenant/BYOD domain the
//     user is on. We encode `<origin>/proxy/api/auth` because Better
//     Auth's client treats any baseURL with a path as the full auth
//     root verbatim (won't auto-append `/api/auth`).
//
// SSR: `authClient` methods are never invoked server-side (the dashboard
// uses `authServerClient` for that), but Better Auth's constructor still
// validates baseURL with `new URL(...)`, so we hand it the public API
// URL as an absolute-URL placeholder.
/** True when the URL carries more than a bare origin. Malformed values count as bare. */
function hasPath(value: string): boolean {
  try {
    const { pathname } = new URL(value);

    return pathname !== '' && pathname !== '/';
  } catch {
    return false;
  }
}

function resolveBaseURL() {
  if (typeof window === 'undefined') {
    return env.PUBLIC_SERVER_URL || 'http://localhost:3002';
  }
  if (dev) {
    // `PUBLIC_SERVER_URL` answers to two conventions at once: the RPC client
    // reads it as the API root, while Better Auth reads any *path-bearing*
    // baseURL as the auth root verbatim (see the note above). They agree only
    // while the value is a bare origin — the classic local shape, dashboard on
    // :5173 and API on :3002.
    //
    // A dev server proxied on its own origin (`https://dev.mpstar.ma/proxy`)
    // breaks that agreement: deferring to it here asks for
    // `/proxy/get-session` and gets a 404, which reads as a broken login and
    // not as a misread URL. Same-origin `/api/auth` is forwarded by
    // hooks.server.ts, so it is the right root in that shape.
    if (env.PUBLIC_SERVER_URL && !hasPath(env.PUBLIC_SERVER_URL)) {
      return env.PUBLIC_SERVER_URL;
    }

    return `${window.location.origin}/api/auth`;
  }
  if (env.PUBLIC_IS_SELFHOSTED === 'true') {
    return `${window.location.origin}/api/auth`;
  }
  return `${window.location.origin}/proxy/api/auth`;
}

const baseURL = resolveBaseURL();

export const authClient = createAuthClient({
  baseURL,
  fetchOptions: {
    credentials: 'include' // Include cookies in requests
  },
  plugins: [
    ssoClient({
      domainVerification: {
        enabled: true
      }
    })
  ]
});
