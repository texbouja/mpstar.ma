import { COURSE_GATE, courseDataScope } from '@cio/utils/constants';
import {
  ZHomeworkCreate,
  ZHomeworkExtension,
  ZHomeworkExtensionParam,
  ZHomeworkGrade
} from '@cio/utils/validation/exercise';
import {
  deleteExerciseExtension,
  listExerciseExtensions,
  updateSubmissionFeedback,
  upsertExerciseExtension
} from '@cio/db/queries/exercise';

import { Hono } from '@api/utils/hono';
import { authMiddleware } from '@api/middlewares/auth';
import { courseGate } from '@api/middlewares/course-gate';
import { courseTeamMemberMiddleware } from '@api/middlewares/course-team-member';
import { createHomework } from '@cio/core/services/exercise/homework';
import { handleError } from '@api/utils/errors';
import { zValidator } from '@hono/zod-validator';

/**
 * A devoir libre: a statement published, files handed back, a mark and an
 * appreciation afterwards — and no question anywhere on screen.
 *
 * The routes are its own rather than an extension of the exercise routes,
 * because the screen is its own: creating one must not go through the question
 * editor, so the client never has to know that a FILE_UPLOAD question carries
 * the upload. See prd/espace-de-cours/plan-execution.md § Lot B, arbitrage 3.
 */
export const homeworkRouter = new Hono()
  .post('/', authMiddleware, courseTeamMemberMiddleware, zValidator('json', ZHomeworkCreate), async (c) => {
    try {
      const courseId = c.req.param('courseId')!;
      const data = c.req.valid('json');
      const homework = await createHomework(courseId, data);

      return c.json({ success: true, data: homework }, 201);
    } catch (error) {
      return handleError(c, error, 'Failed to create homework');
    }
  })
  /** The three fields of a devoir libre's correction, written in one go. */
  .put(
    '/:exerciseId/submission/:submissionId/grade',
    authMiddleware,
    courseTeamMemberMiddleware,
    zValidator('json', ZHomeworkGrade),
    async (c) => {
      try {
        const submissionId = c.req.param('submissionId')!;
        const data = c.req.valid('json');
        const submission = await updateSubmissionFeedback(submissionId, data);

        return c.json({ success: true, data: submission }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to grade homework');
      }
    }
  )
  .get('/:exerciseId/extension', authMiddleware, courseGate(COURSE_GATE.READ), async (c) => {
    try {
      const exerciseId = c.req.param('exerciseId')!;
      const access = c.get('courseAccess');
      const extensions = await listExerciseExtensions(exerciseId);

      // A learner sees their own extension, never the class's.
      if (access && courseDataScope(access) === 'own') {
        const user = c.get('user')!;
        return c.json({ success: true, data: extensions.filter((row) => row.profileId === user.id) }, 200);
      }

      return c.json({ success: true, data: extensions }, 200);
    } catch (error) {
      return handleError(c, error, 'Failed to list extensions');
    }
  })
  /** An explicit, traced act, on one learner and one only. */
  .post(
    '/:exerciseId/extension',
    authMiddleware,
    courseTeamMemberMiddleware,
    zValidator('json', ZHomeworkExtension),
    async (c) => {
      try {
        const exerciseId = c.req.param('exerciseId')!;
        const user = c.get('user')!;
        const { profileId, extendedUntil } = c.req.valid('json');

        const extension = await upsertExerciseExtension({
          exerciseId,
          profileId,
          extendedUntil,
          grantedByProfileId: user.id
        });

        return c.json({ success: true, data: extension }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to grant extension');
      }
    }
  )
  .delete(
    '/:exerciseId/extension/:profileId',
    authMiddleware,
    courseTeamMemberMiddleware,
    zValidator('param', ZHomeworkExtensionParam),
    async (c) => {
      try {
        const { exerciseId, profileId } = c.req.valid('param');
        const removed = await deleteExerciseExtension(exerciseId, profileId);

        return c.json({ success: true, data: removed }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to revoke extension');
      }
    }
  );
