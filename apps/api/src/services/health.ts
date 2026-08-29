import { isDatabaseReachable } from '@cio/db/queries/system';
import { logTransientRedisEvent, redis } from '@cio/core/utils/redis/redis';

export type HealthReport = {
  status: 'ok' | 'degraded';
  postgres: boolean;
  redis: boolean;
};

/**
 * A health check that hangs is worse than one that answers "no": Docker's
 * probe, the proxy and any monitor all have their own deadline, and a wedged
 * dependency must not hold the response past it. Postgres alone would wait
 * `connect_timeout` (10s).
 */
const PROBE_TIMEOUT_MS = 2000;

async function withinDeadline(probe: Promise<boolean>): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined;
  const deadline = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), PROBE_TIMEOUT_MS);
  });

  try {
    return await Promise.race([probe, deadline]);
  } finally {
    clearTimeout(timer);
  }
}

async function isRedisReachable(): Promise<boolean> {
  try {
    const reply = await redis.ping();

    return reply === 'PONG';
  } catch (error) {
    logTransientRedisEvent('Redis ping failed during health check', error);

    return false;
  }
}

/**
 * Both dependencies are probed, but they do not weigh the same, and the route
 * turns that into two different status codes:
 *
 * - **Postgres is required.** Without it the API cannot answer a single
 *   meaningful request, so its loss means "do not send me traffic".
 * - **Redis is not.** The rate limiter and the OAuth handoff degrade on
 *   purpose when it is gone (`connectRedis` says as much: the API starts
 *   without it), so reporting it as unservable would take a working instance
 *   out of rotation over a feature that already knows how to cope.
 *
 * Hence `status: 'degraded'` covers both cases while the booleans say which
 * one, and the HTTP status answers only the question a proxy asks.
 */
export async function getHealthReport(): Promise<HealthReport> {
  const [postgres, redisReachable] = await Promise.all([
    withinDeadline(isDatabaseReachable()),
    withinDeadline(isRedisReachable())
  ]);
  const status = postgres && redisReachable ? 'ok' : 'degraded';

  return { status, postgres, redis: redisReachable };
}

/** True when the instance can serve traffic — Postgres is the whole test. */
export function canServeTraffic(report: HealthReport): boolean {
  return report.postgres;
}
