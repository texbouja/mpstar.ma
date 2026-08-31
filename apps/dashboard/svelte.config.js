import 'dotenv/config';

import adapterNode from '@sveltejs/adapter-node';
import { getCspDomains } from './src/lib/utils/csp-domains.js';
import path from 'path';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

const IS_CLOUDFLARE = process.env.CI_ENVIRONMENT === 'cloudflare';

const adapterCloudflare = IS_CLOUDFLARE ? (await import('@sveltejs/adapter-cloudflare')).default : null;
const isSelfHosted = process.env.PUBLIC_IS_SELFHOSTED === 'true';
const serverUrl = process.env.PUBLIC_SERVER_URL ?? '';
const csp = getCspDomains(isSelfHosted, serverUrl);

/**
 * The dev API (`3002`) and the dev object storage (`9000`), which the CSP baked
 * into the build has to allow while `pnpm dashboard:dev` runs — SvelteKit applies
 * these directives in development too.
 *
 * A build whose API is not on localhost is not a development build, so shipping
 * those origins there only advertises, in a policy served to the public, two
 * ports the deployment never talks to. `PUBLIC_SERVER_URL` already tells the two
 * apart, and every deployment sets it.
 *
 * Deployment-specific origins belong to the runtime env vars instead
 * (`CSP_CONNECT_SRC_DOMAINS` and friends, applied in `hooks.server.ts`): that is
 * what keeps a pre-built image configurable — see `csp-domains.js`.
 */
const isLocalBuild = serverUrl.startsWith('http://localhost') || serverUrl.startsWith('http://127.0.0.1');
const devApiOrigin = isLocalBuild ? ['http://localhost:3002'] : [];
const devStorageOrigin = isLocalBuild ? ['http://localhost:9000'] : [];

const cspDirectives = {
  'default-src': ['self'],
  'script-src': ['self', ...csp.scriptSrc, 'unsafe-hashes', 'unsafe-eval'],
  'style-src': ['self', 'unsafe-inline', ...csp.styleSrc],
  'style-src-elem': ['self', 'unsafe-inline', ...csp.styleSrc],
  // data: covers inlined woff2 (e.g. PDF.js / icon fonts); file fonts use 'self'
  'font-src': ['self', 'data:', ...csp.fontSrc],
  'img-src': ['self', 'data:', ...csp.mediaSrc, 'blob:', ...devStorageOrigin],
  'media-src': [
    'self',
    ...csp.mediaSrc,
    'data:',
    'blob:',
    ...devStorageOrigin,
    ...(csp.apiOrigin ? [csp.apiOrigin] : [])
  ],
  'frame-src': ['self', ...csp.frameSrc],
  'connect-src': [
    'self',
    'blob:',
    ...devApiOrigin,
    ...devStorageOrigin,
    ...(csp.apiOrigin ? [csp.apiOrigin] : []),
    ...csp.connectSrc
  ],
  'worker-src': ['self', 'blob:'],
  'object-src': ['none'],
  'base-uri': ['self'],
  'form-action': ['self'],
  // 'self' allows same-origin iframes (e.g. widget preview at /widget-preview). 'none' blocks all embedding.
  'frame-ancestors': ['self']
};

/** @type {import('@sveltejs/kit').Config} */
const config = {
  preprocess: [vitePreprocess({})],
  kit: {
    // Default: Node server (Render, Docker). Opt into Cloudflare Pages only when CI_ENVIRONMENT=cloudflare.
    adapter: IS_CLOUDFLARE ? adapterCloudflare() : adapterNode(),
    alias: {
      $lib: path.resolve('./src/lib'),
      $features: path.resolve('./src/lib/features'),
      $mail: path.resolve('./src/mail'),
      '$src/tools': path.resolve('./node_modules/@cio/ui/src/tools/index.ts'),
      '$src/base/*': path.resolve('./node_modules/@cio/ui/src/base/*'),
      '@cio/ui': path.resolve('./node_modules/@cio/ui/src'),
      '@cio/ui/*': path.resolve('./node_modules/@cio/ui/src/*'),
      '@cio/api': path.resolve('./node_modules/@cio/api/dist'),
      '@cio/api/*': path.resolve('./node_modules/@cio/api/dist/*'),
      '@cio/utils': path.resolve('./node_modules/@cio/utils/dist'),
      '@cio/utils/*': path.resolve('./node_modules/@cio/utils/dist/*'),
      '@cio/db/types': path.resolve('./node_modules/@cio/db/src/types.ts')
    },
    csp: {
      mode: 'auto',
      directives: {
        ...cspDirectives,
        'upgrade-insecure-requests': true
      },
      reportOnly: {
        ...cspDirectives,
        'report-uri': ['/csp-report']
      }
    }
  }
};

export default config;
