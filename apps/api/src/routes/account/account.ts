import {
  createViewAsStudentToken,
  getAccountData,
  requestPasswordResetService,
  updateUser
} from '@api/services/account';

import { Hono } from '@api/utils/hono';
import { ZRequestPasswordReset, ZUpdateProfile } from '@cio/utils/validation/account';
import { accountWorkspacesRouter } from '@api/routes/account/workspaces';
import { authMiddleware } from '@api/middlewares/auth';
import { getProfileById } from '@cio/db/queries/auth';
import { handleError } from '@api/utils/errors';
import { zValidator } from '@hono/zod-validator';

export const accountRouter = new Hono()
  .route('/', accountWorkspacesRouter)
  /**
   * POST /account/password/forgot
   *
   * Publique par nécessité — on la demande précisément quand on ne peut plus se
   * connecter. **Répond toujours 200 et toujours la même chose** : dire si le
   * compte existe ou si les adresses s'accordent renseignerait un inconnu.
   */
  .post('/password/forgot', zValidator('json', ZRequestPasswordReset), async (c) => {
    try {
      const { email, contactEmail } = c.req.valid('json');
      const origin = c.req.header('origin') ?? '';

      await requestPasswordResetService({ email, contactEmail, redirectTo: `${origin}/reset` });

      return c.json({ success: true, data: { received: true } }, 200);
    } catch (error) {
      // Même une panne d'envoi ne se raconte pas ici : la réponse est un accusé
      // de réception, pas un compte rendu.
      console.error('password/forgot error:', error);

      return c.json({ success: true, data: { received: true } }, 200);
    }
  })
  .get('/', authMiddleware, async (c) => {
    const user = c.get('user')!;

    try {
      console.time('accountRouter');
      const accountData = await getAccountData(user.id);
      console.timeEnd('accountRouter');

      return c.json(
        {
          success: true,
          user,
          profile: accountData.profile,
          organizations: accountData.organizations,
          licenseFeatures: accountData.licenseFeatures,
          instance: accountData.instance
        },
        200
      );
    } catch (error) {
      return handleError(c, error, 'Failed to fetch account data');
    }
  })
  .put('/profile', authMiddleware, zValidator('json', ZUpdateProfile), async (c) => {
    const user = c.get('user')!;

    try {
      const validatedData = c.req.valid('json');

      const updatedProfile = await updateUser(user.id, validatedData);

      return c.json(
        {
          success: true,
          profile: updatedProfile
        },
        200
      );
    } catch (error) {
      return handleError(c, error, 'Failed to update profile');
    }
  })
  .post('/view-as-student-token', authMiddleware, async (c) => {
    const user = c.get('user')!;

    try {
      // Self sign-in only — mints a login-link token for the current user so they
      // can be auto-authenticated on the org domain to preview the student experience.
      const token = await createViewAsStudentToken({ id: user.id, email: user.email });

      return c.json(
        {
          success: true,
          data: { token }
        },
        200
      );
    } catch (error) {
      return handleError(c, error, 'Failed to create view-as-student token');
    }
  })
  .get('/profile', authMiddleware, async (c) => {
    const user = c.get('user')!;

    try {
      const profile = await getProfileById(user.id);

      if (!profile) {
        return c.json(
          {
            success: false,
            error: 'Profile not found'
          },
          404
        );
      }

      return c.json(
        {
          success: true,
          profile
        },
        200
      );
    } catch (error) {
      return handleError(c, error, 'Failed to fetch profile');
    }
  });
