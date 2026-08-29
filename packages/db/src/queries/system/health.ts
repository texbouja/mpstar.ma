import { db, sql } from '@db/drizzle';

/**
 * Cheapest possible round-trip to Postgres: it proves the pool can hand out a
 * connection and that the server answers, without reading a row of anything.
 *
 * Unlike every other query here it **returns false instead of throwing**. A
 * health check reports on a dependency; it is not itself a failure. Throwing
 * would turn "Postgres is down" into a 500 with no body, which is precisely
 * the information the caller came for.
 */
export async function isDatabaseReachable(): Promise<boolean> {
  try {
    await db.execute(sql`select 1`);

    return true;
  } catch (error) {
    console.error('isDatabaseReachable error:', error);

    return false;
  }
}
