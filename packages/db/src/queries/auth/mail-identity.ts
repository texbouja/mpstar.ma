import { db } from '@db/drizzle';
import { sql } from 'drizzle-orm';

/**
 * The identities the mail server should know about.
 *
 * Read from the `mail_directory` view — the very surface the mail server itself
 * would read if it took its directory from here (migrations 0027 and 0028).
 * Restating its rules in TypeScript would give « who has a mailbox » two
 * definitions, and they would drift; drift is the thing this whole bridge
 * exists to prevent.
 */

/** One person as the bridge needs them. */
export interface MailIdentity {
  userId: string;
  /** The full address, which is also the login on both sides. */
  email: string;
  displayName: string;
  /** The bcrypt hash exactly as better-auth wrote it. Never a clear password. */
  passwordHash: string;
  /** False once banned in the application — the mailbox is then closed, not deleted. */
  isActive: boolean;
}

/**
 * A `type` and not an `interface`: `db.execute` wants a row type assignable to
 * `Record<string, unknown>`, and a TypeScript interface has no implicit index
 * signature — the same shape written as a type alias does.
 */
type MailDirectoryRow = {
  user_id: string;
  name: string;
  description: string;
  secret: string;
  active: boolean;
};

function toIdentity(row: MailDirectoryRow): MailIdentity {
  return {
    userId: row.user_id,
    email: row.name,
    displayName: row.description,
    passwordHash: row.secret,
    isActive: row.active
  };
}

export async function readMailIdentity(userId: string): Promise<MailIdentity | null> {
  try {
    // This driver answers with the rows themselves, not with a `{ rows }`
    // envelope.
    const rows = await db.execute<MailDirectoryRow>(
      sql`SELECT user_id, name, description, secret, active FROM mail_directory WHERE user_id = ${userId} LIMIT 1`
    );
    const row = rows[0];

    return row ? toIdentity(row) : null;
  } catch (error) {
    console.error('readMailIdentity error:', error);
    throw new Error('Failed to read the mail identity');
  }
}

/** Every identity the mail server should know about — what the reconciliation sweep walks. */
export async function listMailIdentities(): Promise<MailIdentity[]> {
  try {
    const rows = await db.execute<MailDirectoryRow>(
      sql`SELECT user_id, name, description, secret, active FROM mail_directory ORDER BY name`
    );

    return [...rows].map(toIdentity);
  } catch (error) {
    console.error('listMailIdentities error:', error);
    throw new Error('Failed to list the mail identities');
  }
}

/**
 * Marks an address as verified.
 *
 * An account created for somebody by somebody else opens on a **blocking**
 * verification modal, which they cannot pass without reading a mailbox they
 * have not yet been told about. Created by an administrator means verified by
 * an administrator; the alternative is an account that exists and cannot be
 * used.
 */
export async function markEmailVerified(userId: string): Promise<void> {
  try {
    await db.execute(sql`UPDATE "user" SET email_verified = true WHERE id = ${userId}`);
    await db.execute(sql`UPDATE profile SET is_email_verified = true WHERE id = ${userId}`);
  } catch (error) {
    console.error('markEmailVerified error:', error);
    throw new Error('Failed to mark the address as verified');
  }
}
