import * as z from 'zod';

const envSchema = z.object({
  SMTP_HOST: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  SMTP_PORT: z.string().optional(),
  SMTP_SENDER: z.string().optional(),
  SMTP_USER: z.string().optional(),
  ZOHO_TOKEN: z.string().optional(),
  /** Public dashboard origin, used to build absolute asset URLs in emails. */
  DASHBOARD_ORIGIN: z.string().optional(),
  /** Absolute URL of the masthead logo. Overrides the DASHBOARD_ORIGIN default. */
  EMAIL_LOGO_URL: z.string().optional()
});

export const env = envSchema.parse(process.env);
