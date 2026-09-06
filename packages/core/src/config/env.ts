import * as z from 'zod';

const envSchema = z.object({
  // Legacy Cloudflare R2 config (used when OBJECT_STORAGE_* vars are absent)
  CLOUDFLARE_ACCESS_KEY: z.string().optional(),
  CLOUDFLARE_ACCOUNT_ID: z.string().optional(),
  CLOUDFLARE_BUCKET_DOMAIN: z.string().optional(),
  CLOUDFLARE_RENDERING_API_KEY: z.string().optional(),
  CLOUDFLARE_SECRET_ACCESS_KEY: z.string().optional(),
  CLOUDFLARE_IMAGE_BUCKET_DOMAIN: z.string().optional(),
  APPROXIMATED_API_KEY: z.string().optional(),
  APPROXIMATED_TARGET_ADDRESS: z.string().optional(),
  /** Public IP customers point their A record to (Approximated edge IP). */
  APPROXIMATED_DNS_TARGET_IP: z.string().optional(),
  /** Optional CNAME target customers can point to instead of A record. */
  APPROXIMATED_DNS_TARGET_CNAME: z.string().optional(),
  // S3-compatible storage (MinIO, AWS S3, or other S3-compatible backends)
  OBJECT_STORAGE_ENDPOINT: z.string().optional(),
  OBJECT_STORAGE_REGION: z.string().optional(),
  OBJECT_STORAGE_ACCESS_KEY_ID: z.string().optional(),
  OBJECT_STORAGE_SECRET_ACCESS_KEY: z.string().optional(),
  OBJECT_STORAGE_FORCE_PATH_STYLE: z.string().optional(),
  OBJECT_STORAGE_BUCKET_VIDEOS: z.string().optional(),
  OBJECT_STORAGE_BUCKET_DOCUMENTS: z.string().optional(),
  OBJECT_STORAGE_BUCKET_MEDIA: z.string().optional(),
  /** Public URL base for media bucket (images, thumbnails). Required for image uploads. */
  OBJECT_STORAGE_MEDIA_PUBLIC_BASE_URL: z.string().optional(),
  /** Optional: endpoint for presigned URLs when different from internal (e.g. browser-reachable) */
  OBJECT_STORAGE_PUBLIC_ENDPOINT: z.string().optional(),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  OPENAPI_URL: z.string().optional(),
  PORT: z.string().optional(),
  REDIS_URL: z.string().optional(),
  PUBLIC_EMBED_BASE_URL: z.string().optional(),
  PUBLIC_SERVER_URL: z.string().optional(),
  /**
   * The mail server's management API — how the platform provisions a mailbox.
   *
   * Optional: an installation without a mail server of its own simply never
   * provisions, and the alignment job says so instead of failing. The account
   * behind these credentials is a **service principal** (`provisioning@`), not
   * the recovery administrator and not a person's account.
   */
  STALWART_API_URL: z.string().optional(),
  STALWART_API_USER: z.string().optional(),
  STALWART_API_SECRET: z.string().optional(),
  /** The domain mailboxes are opened under, e.g. `mpstar.ma`. */
  STALWART_MAIL_DOMAIN: z.string().optional(),
  /**
   * Les comptes que l'interface ne peut ni supprimer, ni fermer, ni rétrograder
   * — adresses séparées par des virgules.
   *
   * Hors du dépôt et hors de la base, à dessein : un compte de dernier recours
   * ne doit pas pouvoir être déprotégé par la même interface qui le supprimerait
   * ensuite. Le lever demande d'entrer sur la machine, ce qui est exactement le
   * niveau d'effort souhaité.
   */
  PROTECTED_ACCOUNT_EMAILS: z.string().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  SMTP_PORT: z.string().optional(),
  SMTP_SENDER: z.string().optional(),
  SMTP_USER: z.string().optional(),
  ZOHO_TOKEN: z.string().optional(),
  TRUSTED_ORIGINS: z.string().optional(),
  PRIVATE_SERVER_KEY: z.string().optional(),
  UNSPLASH_API_KEY: z.string().optional(),
  /** Google OAuth client. Both halves must be set for Google sign-in to be offered. */
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  /** When 'true', instance runs in self-hosted mode: single org, auto-enroll as student, no org switching */
  PUBLIC_IS_SELFHOSTED: z.string().optional(),
  /**
   * Video upload is off unless this is explicitly "true".
   *
   * Uploading video is the one action a single user can take that costs the
   * server disproportionately — storage that never shrinks, and ffmpeg probing,
   * thumbnailing and audio extraction on a machine shared with the database.
   * Embedding an external video (YouTube and the like) is unaffected: it creates
   * an asset with `isExternal` and no storage key, so no media job is enqueued.
   */
  ALLOW_VIDEO_UPLOAD: z.string().optional(),
  /** License key for enterprise features (SSO, token-auth, no-tracking, etc.) */
  LICENSE_KEY: z.string().optional(),
  /**
   * Base URL of an external license-verification service. Unset by default:
   * MPStar runs no such service, so the API grants every feature locally
   * instead of calling out. See `apps/api/src/services/license.ts`.
   */
  LICENSE_API_URL: z.string().optional(),
  /** Dashboard origin for invite/email links (e.g. https://app.yourdomain.com). When set, all email links point here instead of app.mpstar.ma. Required for self-hosted. */
  DASHBOARD_ORIGIN: z.string().optional(),
  /**
   * Shared password for the /admin/queues HTTP Basic Auth prompt. When set, the
   * dashboard mounts in production and challenges with `WWW-Authenticate: Basic`,
   * accepting any username with this password — keeps the secret out of the
   * URL/history. Leave unset to keep the dashboard hidden outside dev.
   */
  QUEUE_DASHBOARD_PASSWORD: z.string().optional(),
  /** Optional Bearer token for Jina Reader (higher rate limits). */
  JINA_API_KEY: z.string().optional(),
  /** Max completed fetch_documentation_url calls per agent conversation (default 15). */
  AGENT_MAX_FETCHES_PER_CONVERSATION: z
    .string()
    .optional()
    .transform((v) => {
      if (v === undefined || v === '') {
        return 15;
      }

      const parsed = Number(v);

      return Number.isFinite(parsed) && parsed >= 1 ? Math.trunc(parsed) : 15;
    }),
  /** Sentry error tracking (server-side). Leave SENTRY_DSN unset to disable. */
  SENTRY_DSN: z.string().optional(),
  SENTRY_ENVIRONMENT: z.string().optional(),
  SENTRY_TRACES_SAMPLE_RATE: z.string().optional(),
  /** Max fetch_documentation_url calls per org per UTC day (default 500). */
  AGENT_MAX_FETCHES_PER_ORG_PER_DAY: z
    .string()
    .optional()
    .transform((v) => {
      if (v === undefined || v === '') {
        return 500;
      }

      const parsed = Number(v);

      return Number.isFinite(parsed) && parsed >= 1 ? Math.trunc(parsed) : 500;
    }),
  /** Max course lesson document upload size in megabytes (default 5). */
  UPLOAD_MAX_DOCUMENT_MB: z.string().optional(),
  /** Max image upload size in megabytes — avatars, media, editor images (default 5). */
  UPLOAD_MAX_IMAGE_MB: z.string().optional(),
  /** Max lesson video upload size in megabytes (default 800). */
  UPLOAD_MAX_VIDEO_MB: z.string().optional(),
  /** Max exercise assignment file upload size in megabytes (default 2). */
  UPLOAD_MAX_EXERCISE_FILE_MB: z.string().optional(),
  /** Max AI assistant document upload size in megabytes (default 5). */
  UPLOAD_MAX_AGENT_DOCUMENT_MB: z.string().optional(),
  /** Max org landing page image upload size in megabytes (default 0.5). */
  UPLOAD_MAX_LANDING_IMAGE_MB: z.string().optional(),
  /** Max media thumbnail upload size in megabytes (default 5). */
  UPLOAD_MAX_THUMBNAIL_MB: z.string().optional()
});

export const env = envSchema.parse(process.env);

/**
 * Ce compte est-il hors d'atteinte de l'interface ?
 *
 * La comparaison est insensible à la casse et tolère les espaces autour des
 * virgules : la variable est écrite à la main sur le serveur, et une protection
 * qui saute sur une espace ne protège rien.
 */
export function isProtectedAccount(email: string | null | undefined): boolean {
  if (!email) return false;

  const protectedList = (env.PROTECTED_ACCOUNT_EMAILS ?? '')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);

  return protectedList.includes(email.trim().toLowerCase());
}
