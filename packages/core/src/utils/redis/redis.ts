import { createClient, type RedisClientType } from 'redis';
import { env } from '../../config/env';

/**
 * General-purpose Redis client (rate limiting, cache, OAuth handoff).
 *
 * Configured for Redis Cloud maintenance / failover resilience:
 * - automatic reconnect with exponential backoff + jitter
 * - error listeners so socket drops never crash the process
 * - fresh DNS on each reconnect (node-redis default)
 *
 * See https://redis.io/docs/latest/operate/rc/resilient-apps/
 * and https://redis.io/docs/latest/develop/clients/nodejs/connect/
 */
const client: RedisClientType = createClient({
  url: env.REDIS_URL,
  // Fail commands instead of queueing them while the socket is down.
  //
  // By default node-redis parks every command in an offline queue and replays
  // it once the connection returns. On a background worker that is a feature.
  // On a request path it is a trap: the promise neither resolves nor rejects,
  // so the `try/catch` that each caller wrote to "degrade gracefully without
  // Redis" never runs, and the request hangs for as long as Redis is away.
  //
  // Measured on this stack: stopping Redis made *every* API request hang —
  // the rate limiter runs on `*`, so nothing got past it. With this option the
  // command rejects at once, the existing catch blocks fire, and the API keeps
  // serving without rate limiting, caching or the OAuth handoff, exactly as
  // `connectRedis` already promises.
  disableOfflineQueue: true,
  socket: {
    // Keep retrying through Redis Cloud maintenance windows; never return false.
    reconnectStrategy(retries) {
      const jitter = Math.floor(Math.random() * 100);
      const delay = Math.min(2 ** retries * 50, 3000);

      return delay + jitter;
    },
    keepAlive: 10_000,
    connectTimeout: 10_000
  }
});

let hasLoggedRedisUnavailable = false;
let isConnected = false;

export function logRedisUnavailableOnce(message: string, error?: unknown): void {
  if (hasLoggedRedisUnavailable) {
    return;
  }

  hasLoggedRedisUnavailable = true;

  if (error) {
    console.warn(message, error);
    return;
  }

  console.warn(message);
}

const TRANSIENT_REDIS_ERROR_CODES = new Set([
  'ECONNABORTED',
  'ECONNRESET',
  'ECONNREFUSED',
  'ETIMEDOUT',
  'EPIPE',
  'ENOTFOUND',
  'EAI_AGAIN',
  'EHOSTUNREACH',
  'ENETUNREACH'
]);

const TRANSIENT_REDIS_MESSAGE_PATTERN =
  /ECONNABORTED|ECONNRESET|ECONNREFUSED|ETIMEDOUT|Connection is closed|Socket closed unexpectedly|Connection timeout|client is closed/i;

const TRANSIENT_REDIS_LOG_INTERVAL_MS = 10_000;
let lastTransientRedisLogAt = 0;

export function logTransientRedisEvent(message: string, error?: unknown): void {
  const now = Date.now();
  if (now - lastTransientRedisLogAt < TRANSIENT_REDIS_LOG_INTERVAL_MS) {
    return;
  }

  lastTransientRedisLogAt = now;

  if (error) {
    console.warn(message, error);
    return;
  }

  console.warn(message);
}

/**
 * True for the connection/socket errors Redis Cloud maintenance & failover
 * throw (ioredis and node-redis alike). Handles `AggregateError` (node-redis
 * surfaces multi-address connect failures this way, e.g. IPv6 + IPv4) by
 * recursing into its sub-errors. Exported so the API's process-level
 * `uncaughtException` guard can distinguish "Redis is briefly unreachable,
 * the client will reconnect" from a genuinely fatal bug.
 */
export function isTransientRedisError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const code = 'code' in error && typeof error.code === 'string' ? error.code : '';
  if (TRANSIENT_REDIS_ERROR_CODES.has(code)) {
    return true;
  }

  const name = 'name' in error && typeof error.name === 'string' ? error.name : '';
  const message = 'message' in error && typeof error.message === 'string' ? error.message : '';
  if (TRANSIENT_REDIS_MESSAGE_PATTERN.test(message) || TRANSIENT_REDIS_MESSAGE_PATTERN.test(name)) {
    return true;
  }

  if ('errors' in error && Array.isArray((error as AggregateError).errors)) {
    return (error as AggregateError).errors.some((sub) => isTransientRedisError(sub));
  }

  return false;
}

// Handle connection events
client.on('error', (err) => {
  if (isTransientRedisError(err)) {
    // Expected during Redis Cloud maintenance — client reconnects automatically.
    logTransientRedisEvent('Redis socket error (reconnecting):', err);
    return;
  }

  logRedisUnavailableOnce('Redis unavailable, Redis-backed features disabled', err);
});

client.on('reconnecting', () => {
  logTransientRedisEvent('Redis client reconnecting');
});

client.on('connect', () => {
  console.log('Redis Client Connected');
});

client.on('ready', () => {
  console.log('Redis Client Ready');
  isConnected = true;
});

client.on('end', () => {
  isConnected = false;
});

export async function connectRedis(): Promise<void> {
  if (!env.REDIS_URL) {
    logRedisUnavailableOnce('REDIS_URL not set, Redis features disabled');
    return;
  }
  if (isConnected || client.isOpen) return;
  try {
    await client.connect();
    isConnected = true;
  } catch (error) {
    logRedisUnavailableOnce('Redis connection failed, API will run without Redis', error);
    // Don't throw - allow API to start; rate limiting and caching will degrade gracefully
  }
}

/**
 * Upper bound for a Redis command issued while a request is waiting.
 *
 * `disableOfflineQueue` above covers "Redis is gone". This covers the other
 * half: a server that keeps the socket open but stops answering. Without a
 * deadline the caller waits as long as the server feels like taking, and on a
 * middleware that runs for every request that is the whole API stalling on a
 * dependency it is supposed to be able to live without.
 */
export const REDIS_COMMAND_DEADLINE_MS = 500;

export async function withRedisDeadline<T>(
  work: Promise<T>,
  deadlineMs: number = REDIS_COMMAND_DEADLINE_MS
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`Redis command exceeded ${deadlineMs}ms`)), deadlineMs);
  });

  try {
    return await Promise.race([work, deadline]);
  } finally {
    clearTimeout(timer);
  }
}

// Export the client (connection will be established before server starts)
export const redis: RedisClientType = client;

// Export type for use in other files
export type RedisClient = RedisClientType;
