import * as z from 'zod';

/**
 * Keeping a person's mailbox in step with the application.
 *
 * The application is authoritative for the people it knows — their name, the
 * hash of their password, and whether they may still sign in. The mail server
 * is authoritative for everything else: aliases, quotas, service accounts, and
 * the mailboxes that outlive a deleted person.
 */

/** Aligning one identity, right after the application changed it. */
export const ZMailDirectoryAlignPayload = z.object({
  /** The application's user id — what the job re-reads, so it never works on stale data. */
  userId: z.string().uuid()
});
export type TMailDirectoryAlignPayload = z.infer<typeof ZMailDirectoryAlignPayload>;

/**
 * The periodic sweep. It carries nothing: what to do is entirely derivable from
 * the two directories, which is what makes it safe to replay.
 */
export const ZMailDirectoryReconcilePayload = z.object({});
export type TMailDirectoryReconcilePayload = z.infer<typeof ZMailDirectoryReconcilePayload>;
