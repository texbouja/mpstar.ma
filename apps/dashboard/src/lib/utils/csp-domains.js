// SaaS default CSP domains, baked in at build time.
// Self-hosted (adapter-node) starts with empty lists; runtime domains
// are added via env vars in hooks.server.ts so pre-built Docker images stay configurable.

// No analytics or error-reporting origin is allowed by default. If you enable
// PostHog, Umami, UserJot, or Sentry via their env vars, add the matching host
// here (or through the runtime CSP env vars in hooks.server.ts).
const saasDefaults = {
  scriptSrc: [
    'https://embed.mpstar.ma',
    'https://cdnjs.cloudflare.com',
    'https://*.senja.io',
    'https://www.youtube.com',
    'https://youtube.com',
    'https://google.com',
    'https://apis.google.com',
    'https://accounts.google.com'
  ],
  styleSrc: [
    'https://cdn.plyr.io',
    'https://unpkg.com/katex@0.12.0/dist/katex.min.css',
    'https://fonts.googleapis.com'
  ],
  connectSrc: [
    'https://*.mpstar.ma',
    'https://mpstar.ma',
    'https://app.mpstar.ma',
    'https://api.mpstar.ma',
    'https://pgrest.mpstar.ma',
    'https://play.mpstar.ma',
    'wss://*.mpstar.ma',
    'https://cdn.plyr.io',
    'https://*.r2.cloudflarestorage.com',
    'https://*.senja.io',
    'https://*.ytimg.com',
    'https://noembed.com',
    'https://www.googleapis.com'
  ],
  // Must stay in step with EMBEDDABLE_HOSTS (@cio/utils/constants): a host that
  // is allowed to be framed but missing here renders a blank rectangle, with no
  // error anywhere. That silence is the whole difficulty of embedding.
  frameSrc: [
    'https://www.youtube.com',
    'https://youtube.com',
    'https://www.youtube-nocookie.com',
    'https://www.google.com',
    'https://google.com',
    'https://drive.google.com',
    'https://docs.google.com',
    'https://player.vimeo.com',
    'https://vimeo.com',
    'https://www.desmos.com',
    'https://desmos.com',
    'https://www.geogebra.org',
    'https://geogebra.org'
  ],
  fontSrc: ['https://fonts.gstatic.com', 'https://cdn.plyr.io'],
  mediaSrc: ['https:']
};

/**
 * @param {boolean} isSelfHosted
 * @param {string | undefined} serverUrl - PUBLIC_SERVER_URL, added to connect-src for SaaS builds
 */
export function getCspDomains(isSelfHosted, serverUrl) {
  if (isSelfHosted) {
    return {
      scriptSrc: [],
      styleSrc: [],
      connectSrc: [],
      frameSrc: [],
      fontSrc: [],
      mediaSrc: [],
      apiOrigin: null
    };
  }

  return {
    ...saasDefaults,
    apiOrigin: serverUrl ?? null
  };
}
