/**
 * Hosts a course page may put inside a frame.
 *
 * The web's default answer to being framed is no: most sites send
 * `X-Frame-Options: DENY` or a `frame-ancestors` directive, and a browser
 * enforcing them renders **an empty rectangle with no error**. A generic
 * "embed any URL" feature would therefore produce blank boxes and a teacher
 * concluding the product is broken.
 *
 * So the rule is inverted: a link card by default, a frame only for hosts known
 * to allow it and useful in a prépa. A host outside this list degrades to a
 * link — never to an empty frame.
 *
 * Every host here must also appear in the dashboard's `frame-src` CSP
 * (`apps/dashboard/src/lib/utils/csp-domains.js`). A missing directive produces
 * no readable error either: it produces the same blank.
 *
 * See prd/espace-de-cours/README.md § Décision 5.
 */
export const EMBEDDABLE_HOSTS = [
  'youtube.com',
  'www.youtube.com',
  'youtu.be',
  'www.youtube-nocookie.com',
  'docs.google.com',
  'drive.google.com',
  'player.vimeo.com',
  'vimeo.com',
  'www.desmos.com',
  'desmos.com',
  'www.geogebra.org',
  'geogebra.org'
] as const;

export type EmbeddableHost = (typeof EMBEDDABLE_HOSTS)[number];

/** How a pasted URL should be rendered. A link always works; a frame rarely does. */
export type EmbedRendering = { mode: 'frame'; url: string; host: string } | { mode: 'link'; url: string; host: string };

/**
 * Decides between a frame and a link card. Anything unparseable, or served over
 * plain HTTP inside an HTTPS page, is a link: a mixed-content frame is another
 * way of rendering a blank.
 */
export function resolveEmbedRendering(rawUrl: string): EmbedRendering | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:') {
    return { mode: 'link', url: parsed.toString(), host: parsed.hostname };
  }

  const host = parsed.hostname.toLowerCase();
  const allowed = (EMBEDDABLE_HOSTS as readonly string[]).includes(host);

  return { mode: allowed ? 'frame' : 'link', url: parsed.toString(), host };
}
