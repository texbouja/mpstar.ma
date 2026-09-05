import { env } from '../../config/env';

/**
 * The bridge to the mail server's directory.
 *
 * Stalwart keeps its own list of accounts; the application keeps its own list of
 * people. This module is the only place the two meet, and it meets them in one
 * direction: **the application pushes, the mail server never reads back**.
 *
 * What travels is the **bcrypt hash**, never a password. Stalwart stores a
 * secret in the format it is given and verifies it without re-hashing (proven on
 * twelve accounts on 5 September 2026), so a person keeps one password across
 * both systems without the clear text ever leaving the database.
 *
 * Management goes through JMAP in Stalwart v0.16 — the older REST API is gone,
 * and its absence looks like a closed door when it is only a moved one. The
 * methods used here are `x:Account/{query,get,set}` under the `urn:stalwart:jmap`
 * capability.
 */

/** What the application knows about a person, as the mail server needs it. */
export interface MailboxIdentity {
  /** The local part: `sehli` for `sehli@mpstar.ma`. */
  localPart: string;
  /** Shown in the mail server's own screens; the person's name, or their address. */
  displayName: string;
  /** The bcrypt hash exactly as better-auth wrote it. Never a clear password. */
  passwordHash: string;
}

export interface MailBridgeResult {
  /** `skipped` when no mail server is configured — an installation may have none. */
  outcome: 'created' | 'updated' | 'disabled' | 'skipped' | 'absent';
  accountId?: string;
}

interface JmapResponse {
  methodResponses: [string, Record<string, unknown>, string][];
}

function credentials(): { url: string; auth: string; domain: string } | null {
  const { STALWART_API_URL, STALWART_API_USER, STALWART_API_SECRET, STALWART_MAIL_DOMAIN } = env;

  if (!STALWART_API_URL || !STALWART_API_USER || !STALWART_API_SECRET || !STALWART_MAIL_DOMAIN) return null;

  const auth = Buffer.from(`${STALWART_API_USER}:${STALWART_API_SECRET}`).toString('base64');

  return { url: STALWART_API_URL.replace(/\/$/, ''), auth, domain: STALWART_MAIL_DOMAIN };
}

/** One JMAP call. Errors carry the method name, since a failure here is silent everywhere else. */
async function call(method: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const config = credentials();
  if (!config) throw new Error('The mail server is not configured');

  const response = await fetch(`${config.url}/jmap/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Basic ${config.auth}` },
    body: JSON.stringify({ using: ['urn:stalwart:jmap'], methodCalls: [[method, args, 'c0']] })
  });

  if (!response.ok) {
    throw new Error(`Mail server refused ${method}: HTTP ${response.status}`);
  }

  const body = (await response.json()) as JmapResponse;
  const [name, payload] = body.methodResponses[0];

  if (name === 'error') {
    throw new Error(`Mail server refused ${method}: ${JSON.stringify(payload)}`);
  }

  return payload;
}

/** The domain's id, which every account creation needs. */
async function domainId(): Promise<string> {
  const config = credentials();
  if (!config) throw new Error('The mail server is not configured');

  const found = (await call('x:Domain/query', { filter: { name: config.domain } })) as { ids?: string[] };
  const id = found.ids?.[0];

  if (!id) throw new Error(`The mail server does not know the domain ${config.domain}`);

  return id;
}

/** The account id behind a local part, or `null` when the mail server has never heard of it. */
export async function findMailbox(localPart: string): Promise<string | null> {
  const found = (await call('x:Account/query', { filter: { name: localPart } })) as { ids?: string[] };

  return found.ids?.[0] ?? null;
}

/**
 * Creates the mailbox, or brings its secret and name back in line.
 *
 * Idempotent on purpose: the alignment job may run twice for one change, and the
 * reconciliation sweep replays it for everybody. Replaying must be dull.
 */
export async function upsertMailbox(identity: MailboxIdentity): Promise<MailBridgeResult> {
  if (!credentials()) return { outcome: 'skipped' };

  const existing = await findMailbox(identity.localPart);
  const secret = { '0': { '@type': 'Password', secret: identity.passwordHash } };

  if (existing) {
    await call('x:Account/set', {
      update: { [existing]: { description: identity.displayName, credentials: secret } }
    });

    return { outcome: 'updated', accountId: existing };
  }

  const created = (await call('x:Account/set', {
    create: {
      new: {
        '@type': 'User',
        name: identity.localPart,
        domainId: await domainId(),
        description: identity.displayName,
        roles: { '@type': 'User' },
        credentials: secret
      }
    }
  })) as { created?: Record<string, { id: string }> };

  return { outcome: 'created', accountId: created.created?.new?.id };
}

/**
 * Closes a mailbox without destroying it.
 *
 * **Deliberately not a deletion.** A person who leaves keeps their messages for
 * a while, and the mailbox is removed later, by hand, from the mail server's own
 * screens (the rule settled on 5 September 2026). What this does is take the
 * secret away: nothing authenticates any more, and nothing is lost.
 */
export async function disableMailbox(localPart: string): Promise<MailBridgeResult> {
  if (!credentials()) return { outcome: 'skipped' };

  const existing = await findMailbox(localPart);
  if (!existing) return { outcome: 'absent' };

  await call('x:Account/set', { update: { [existing]: { credentials: {} } } });

  return { outcome: 'disabled', accountId: existing };
}
