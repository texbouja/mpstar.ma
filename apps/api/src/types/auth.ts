import { auth } from '@cio/db/auth';
import type { CourseAccess } from '@cio/db/queries/group';
import type { TOrganizationApiKey } from '@db/types';

export type AuthSession = {
  Variables: {
    actorId: string | null;
    automationKey: TOrganizationApiKey | null;
    /** What the caller is to the course in the route — set by `courseGate`. */
    courseAccess: CourseAccess | null;
    orgId: string | null;
    orgRoles: Record<string, number>;
    session: typeof auth.$Infer.Session.session | null;
    user: typeof auth.$Infer.Session.user | null;
    userRole: number | null;
  };
};
