import { JOB_NAMES, QUEUE_NAMES } from '../queues/names';
import { QUEUE_DEFAULTS } from '../queues/defaults';
import { getQueue } from '../queues/factories';
import type { TMailDirectoryAlignPayload } from '../payloads/mail-directory';

/**
 * Ask for one person's mailbox to be brought in line — after a creation, a
 * password change, a ban or a rename.
 *
 * Enqueued rather than called: the application's write must not fail because the
 * mail server is slow or down, and a retry belongs to the queue rather than to
 * the request. The periodic reconciliation catches whatever this misses.
 */
export async function enqueueMailDirectoryAlign(payload: TMailDirectoryAlignPayload): Promise<string> {
  const job = await getQueue(QUEUE_NAMES.mailDirectory).add(
    JOB_NAMES.mailDirectory.align,
    payload,
    QUEUE_DEFAULTS[QUEUE_NAMES.mailDirectory]
  );

  return job.id ?? '';
}
