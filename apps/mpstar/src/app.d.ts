import type { TSession, TUser } from '@cio/db/types';

declare global {
  namespace App {
    interface Locals {
      user: TUser | null;
      session: TSession | null;
      /** Organization id → role id, injected into the session by Better Auth's customSession. */
      orgRoles: Record<string, number>;
      /**
       * The organization this request acts in. MPStar is single-organization, so
       * it is resolved once from the session rather than carried in the URL.
       */
      organizationId: string | null;
      /** The signed-in user's role in `organizationId`: ADMIN, TUTOR or STUDENT. */
      roleId: number | null;
    }
    interface PageData {}
    interface Error {}
    interface Platform {}
  }
}

export {};
