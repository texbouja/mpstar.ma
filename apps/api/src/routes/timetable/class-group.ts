import {
  ZClassGroupParam,
  ZClassGroupQuery,
  ZCreateClassGroup,
  ZSetClassGroupMembers,
  ZUpdateClassGroup
} from '@cio/utils/validation/timetable';
import {
  createClassGroupService,
  deleteClassGroupService,
  listClassGroupMembersService,
  listClassGroupsService,
  setClassGroupMembersService,
  updateClassGroupService
} from '@api/services/timetable';
import { CAPABILITY } from '@cio/utils/constants';
import { Hono } from '@api/utils/hono';
import { authMiddleware } from '@api/middlewares/auth';
import { handleError } from '@api/utils/errors';
import { orgCapabilityMiddleware } from '@api/middlewares/org-capability';
import { orgMemberMiddleware } from '@api/middlewares/org-member';
import { zValidator } from '@hono/zod-validator';

/**
 * Le découpage des classes — groupes de TP, trinômes de colle.
 *
 * **Lire ne demande que d'être de la maison**, écrire demande la capacité de
 * poser l'emploi du temps : un professeur doit voir de quel groupe est la
 * séance qu'il assure, sans pouvoir recomposer les trinômes.
 */
export const classGroupRouter = new Hono()
  .get('/', authMiddleware, orgMemberMiddleware, zValidator('query', ZClassGroupQuery), async (c) => {
    try {
      const orgId = c.req.header('cio-org-id')!;
      const { cohortId } = c.req.valid('query');
      const groups = await listClassGroupsService(orgId, cohortId);

      return c.json({ success: true, data: groups }, 200);
    } catch (error) {
      return handleError(c, error, 'Failed to list the class groups');
    }
  })

  .post(
    '/',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.TIMETABLE_WRITE),
    zValidator('json', ZCreateClassGroup),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const data = c.req.valid('json');
        const group = await createClassGroupService(orgId, data);

        return c.json({ success: true, data: group }, 201);
      } catch (error) {
        return handleError(c, error, 'Failed to create the class group');
      }
    }
  )

  .put(
    '/:groupId',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.TIMETABLE_WRITE),
    zValidator('param', ZClassGroupParam),
    zValidator('json', ZUpdateClassGroup),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { groupId } = c.req.valid('param');
        const data = c.req.valid('json');
        const group = await updateClassGroupService(orgId, groupId, data);

        return c.json({ success: true, data: group }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to update the class group');
      }
    }
  )

  .delete(
    '/:groupId',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.TIMETABLE_WRITE),
    zValidator('param', ZClassGroupParam),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { groupId } = c.req.valid('param');
        const result = await deleteClassGroupService(orgId, groupId);

        return c.json({ success: true, data: result }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to delete the class group');
      }
    }
  )

  .get('/:groupId/members', authMiddleware, orgMemberMiddleware, zValidator('param', ZClassGroupParam), async (c) => {
    try {
      const orgId = c.req.header('cio-org-id')!;
      const { groupId } = c.req.valid('param');
      const members = await listClassGroupMembersService(orgId, groupId);

      return c.json({ success: true, data: members }, 200);
    } catch (error) {
      return handleError(c, error, 'Failed to list the class group members');
    }
  })

  /** La composition en entier — l'écran montre la liste complète et l'envoie complète. */
  .put(
    '/:groupId/members',
    authMiddleware,
    orgCapabilityMiddleware(CAPABILITY.TIMETABLE_WRITE),
    zValidator('param', ZClassGroupParam),
    zValidator('json', ZSetClassGroupMembers),
    async (c) => {
      try {
        const orgId = c.req.header('cio-org-id')!;
        const { groupId } = c.req.valid('param');
        const data = c.req.valid('json');
        const result = await setClassGroupMembersService(orgId, groupId, data);

        return c.json({ success: true, data: result }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to set the class group members');
      }
    }
  );
