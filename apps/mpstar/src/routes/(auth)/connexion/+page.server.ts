import { fail, redirect } from '@sveltejs/kit';

import { getApiBaseUrl } from '$lib/server/api';

/**
 * Sign-in posts to Better Auth on the API, then replays the `Set-Cookie` headers
 * it returns onto this origin. The session cookie therefore belongs to the app's
 * host, which is what keeps it first-party and lets `hooks.server.ts` read it.
 */
export const actions = {
  default: async ({ request, fetch, cookies, url }) => {
    const form = await request.formData();
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');

    if (!email || !password) {
      return fail(400, { email, invalid: true });
    }

    const response = await fetch(`${getApiBaseUrl()}/api/auth/sign-in/email`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    if (!response.ok) {
      return fail(401, { email, invalid: true });
    }

    for (const [header, value] of response.headers) {
      if (header.toLowerCase() !== 'set-cookie') continue;

      const [pair] = value.split(';');
      const index = pair.indexOf('=');

      cookies.set(pair.slice(0, index), pair.slice(index + 1), {
        path: '/',
        httpOnly: true,
        sameSite: 'lax',
        // Better Auth already percent-encodes the signed token (`%2F`, `%3D`).
        // SvelteKit re-encodes cookie values by default, which turns `%` into
        // `%25` and silently invalidates the signature — the session then reads
        // back as anonymous with no error anywhere. Store the value verbatim.
        encode: (raw) => raw
      });
    }

    redirect(303, url.searchParams.get('redirect') ?? '/app');
  }
};
