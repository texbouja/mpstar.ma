import './../bootstrap';

import { Worker } from 'bullmq';

import { disableMailbox, upsertMailbox } from '@cio/core/services/mail/stalwart';
import { listMailIdentities, readMailIdentity } from '@cio/db/queries/auth';
import {
  JOB_NAMES,
  QUEUE_NAMES,
  ZMailDirectoryAlignPayload,
  ZMailDirectoryReconcilePayload,
  createRedisConnection
} from '@cio/jobs';

import { errorMessage } from '../utils/cancel';
import { log } from '../utils/logger';

/**
 * Keeping the mail server's directory in step with the application's.
 *
 * Two jobs, and the pair is the point. `align` runs the moment something
 * changes, so a new colleague can read their mail immediately. `reconcile` runs
 * on a schedule and repairs whatever `align` missed — a job that failed all its
 * attempts, a row edited straight in SQL, an account created by hand in the mail
 * server's own screens.
 *
 * The first is the optimisation, the second is the guarantee. Without the sweep,
 * a forgotten call means a silent divergence; with it, divergence has a lifetime
 * measured in hours instead of forever.
 *
 * **The application is authoritative only for the people it knows.** An account
 * the application has never heard of — `notify@`, `admin@`, a mailbox left
 * behind by someone who left — is never touched here. That is why reconciliation
 * walks the application's identities and not the mail server's.
 */

const connection = createRedisConnection();

/** Pushes one identity, or closes its mailbox when the person may no longer sign in. */
async function align(userId: string) {
  const identity = await readMailIdentity(userId);

  if (!identity) {
    log.info('mail-directory-align-skipped', { userId, reason: 'no-mail-identity' });

    return { outcome: 'skipped' as const };
  }

  const localPart = identity.email.split('@')[0];

  if (!identity.isActive) {
    const result = await disableMailbox(localPart);
    log.info('mail-directory-disabled', { userId, localPart, outcome: result.outcome });

    return result;
  }

  const result = await upsertMailbox({
    localPart,
    displayName: identity.displayName,
    passwordHash: identity.passwordHash
  });

  log.info('mail-directory-aligned', { userId, localPart, outcome: result.outcome });

  return result;
}

const worker = new Worker(
  QUEUE_NAMES.mailDirectory,
  async (job) => {
    if (job.name === JOB_NAMES.mailDirectory.align) {
      const data = ZMailDirectoryAlignPayload.parse(job.data ?? {});

      return align(data.userId);
    }

    if (job.name === JOB_NAMES.mailDirectory.reconcile) {
      ZMailDirectoryReconcilePayload.parse(job.data ?? {});

      const identities = await listMailIdentities();
      let aligned = 0;
      let failed = 0;

      // One identity's failure must not abandon the rest: the sweep exists
      // precisely for the days when something is broken.
      for (const identity of identities) {
        try {
          await align(identity.userId);
          aligned += 1;
        } catch (error) {
          failed += 1;
          log.error('mail-directory-reconcile-failed', { userId: identity.userId, error: errorMessage(error) });
        }
      }

      log.info('mail-directory-reconciled', { total: identities.length, aligned, failed });

      return { total: identities.length, aligned, failed };
    }

    log.warn('mail-directory-unknown-job', { name: job.name });

    return null;
  },
  { connection, concurrency: 2 }
);

worker.on('failed', (job, error) => {
  log.error('mail-directory-job-failed', { id: job?.id, name: job?.name, error: errorMessage(error) });
});
