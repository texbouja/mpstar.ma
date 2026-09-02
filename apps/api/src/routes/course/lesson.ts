import {
  ZLessonCommentCreate,
  ZLessonCommentGetParam,
  ZLessonCommentUpdate,
  ZLessonCommentsQuery,
  ZLessonCompletionUpdate,
  ZLessonCreate,
  ZLessonGetParam,
  ZLessonHistoryParam,
  ZLessonHistoryQuery,
  ZLessonListQuery,
  ZLessonReorder,
  ZLessonUpdate,
  ZLessonResourceCreate,
  ZLessonResourceParam,
  ZUpdateLessonWatchProgress
} from '@cio/utils/validation/lesson';
import {
  createLesson,
  createLessonCommentService,
  deleteLessonCommentService,
  deleteLessonService,
  getLesson,
  getLessonCommentsPaginated,
  getLessonCompletionService,
  getLessonHistoryService,
  getLessonWatchProgressService,
  listLessons,
  reorderLessons,
  updateLessonCommentService,
  updateLessonService,
  updateLessonWatchProgressService,
  upsertLessonCompletionService
} from '@api/services/lesson';
import {
  createLessonResourceService,
  deleteLessonResourceService,
  listLessonResourcesService
} from '@api/services/lesson/resource';
import { assertEnrolledStudentContentAccess } from '@api/services/course/access';
import { resolveCourseGroupMemberId } from '@cio/core/services/course/membership';
import { evaluateCourseCertification } from '@api/services/course/completion';
import { ContentType } from '@cio/utils/constants';

import { Hono } from '@api/utils/hono';
import { ZLessonDownloadContent } from '@cio/utils/validation/course';
import { authMiddleware } from '@api/middlewares/auth';
import { courseMemberMiddleware } from '@api/middlewares/course-member';
import { COURSE_GATE } from '@cio/utils/constants';
import { courseGate } from '@api/middlewares/course-gate';
import { courseTeamMemberMiddleware } from '@api/middlewares/course-team-member';
import { lessonCommentAuthorOrTeamMiddleware } from '@api/middlewares/lesson-comment-author-or-team';
import { notifyCourseSessionUpdateService } from '@api/services/course/notify-session';
import { generateLessonPdf } from '@api/utils/lesson';
import { handleError } from '@api/utils/errors';
import { lessonLanguageRouter } from '@api/routes/course/lesson-language';
import { zValidator } from '@hono/zod-validator';

export const lessonRouter = new Hono()
  // Lesson CRUD routes
  .get('/', authMiddleware, courseMemberMiddleware, zValidator('query', ZLessonListQuery), async (c) => {
    try {
      const { courseId, sectionId } = c.req.valid('query');
      const lessons = await listLessons(courseId, sectionId);

      return c.json({ success: true, data: lessons }, 200);
    } catch (error) {
      return handleError(c, error, 'Failed to list lessons');
    }
  })
  .get(
    '/:lessonId/resource',
    authMiddleware,
    courseMemberMiddleware,
    zValidator('param', ZLessonGetParam),
    async (c) => {
      try {
        const { lessonId } = c.req.valid('param');
        const resources = await listLessonResourcesService(lessonId);

        return c.json({ success: true, data: resources }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to fetch lesson resources');
      }
    }
  )
  .post(
    '/:lessonId/resource',
    authMiddleware,
    courseTeamMemberMiddleware,
    zValidator('param', ZLessonGetParam),
    zValidator('json', ZLessonResourceCreate),
    async (c) => {
      try {
        const { lessonId } = c.req.valid('param');
        const data = c.req.valid('json');
        const resource = await createLessonResourceService(lessonId, data);

        return c.json({ success: true, data: resource }, 201);
      } catch (error) {
        return handleError(c, error, 'Failed to create lesson resource');
      }
    }
  )
  .delete(
    '/:lessonId/resource/:resourceId',
    authMiddleware,
    courseTeamMemberMiddleware,
    zValidator('param', ZLessonGetParam.merge(ZLessonResourceParam)),
    async (c) => {
      try {
        const { lessonId, resourceId } = c.req.valid('param');
        const deleted = await deleteLessonResourceService(lessonId, resourceId);

        return c.json({ success: true, data: deleted }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to delete lesson resource');
      }
    }
  )
  .post('/reorder', authMiddleware, courseTeamMemberMiddleware, zValidator('json', ZLessonReorder), async (c) => {
    try {
      const { lessons } = c.req.valid('json');

      const updated = await reorderLessons(lessons);

      return c.json({ success: true, data: updated }, 200);
    } catch (error) {
      return handleError(c, error, 'Failed to reorder lessons');
    }
  })
  .get('/:lessonId', authMiddleware, courseMemberMiddleware, zValidator('param', ZLessonGetParam), async (c) => {
    try {
      const user = c.get('user')!;
      const courseId = c.req.param('courseId')!;
      const { lessonId } = c.req.valid('param');

      await assertEnrolledStudentContentAccess({
        courseId,
        profileId: user.id,
        contentId: lessonId,
        type: ContentType.Lesson
      });

      const [lesson, watchProgress] = await Promise.all([
        getLesson(lessonId),
        getLessonWatchProgressService(lessonId, user.id)
      ]);

      return c.json({ success: true, data: { ...lesson, watchProgress } }, 200);
    } catch (error) {
      return handleError(c, error, 'Failed to fetch lesson');
    }
  })
  .post('/', authMiddleware, courseTeamMemberMiddleware, zValidator('json', ZLessonCreate), async (c) => {
    try {
      const courseId = c.req.param('courseId')!;
      const data = c.req.valid('json');

      const lesson = await createLesson(courseId, { ...data, courseId });

      return c.json({ success: true, data: lesson }, 201);
    } catch (error) {
      return handleError(c, error, 'Failed to create lesson');
    }
  })
  .put(
    '/:lessonId',
    authMiddleware,
    courseTeamMemberMiddleware,
    zValidator('param', ZLessonGetParam),
    zValidator('json', ZLessonUpdate),
    async (c) => {
      try {
        const { lessonId } = c.req.valid('param');
        const data = c.req.valid('json');

        const lesson = await updateLessonService(lessonId, data);

        return c.json({ success: true, data: lesson }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to update lesson');
      }
    }
  )
  .post(
    '/:lessonId/notify-session-update',
    authMiddleware,
    courseGate(COURSE_GATE.ADMINISTER),
    zValidator('param', ZLessonGetParam),
    async (c) => {
      try {
        const courseId = c.req.param('courseId')!;
        const { lessonId } = c.req.valid('param');

        const result = await notifyCourseSessionUpdateService(courseId, lessonId);
        return c.json({ success: true, data: result }, 202);
      } catch (error) {
        return handleError(c, error, 'Failed to notify session update');
      }
    }
  )
  .delete('/:lessonId', authMiddleware, courseTeamMemberMiddleware, zValidator('param', ZLessonGetParam), async (c) => {
    try {
      const { lessonId } = c.req.valid('param');
      const lesson = await deleteLessonService(lessonId);

      return c.json({ success: true, data: lesson }, 200);
    } catch (error) {
      return handleError(c, error, 'Failed to delete lesson');
    }
  })
  // Lesson Comment routes
  .get(
    '/:lessonId/comment',
    authMiddleware,
    courseMemberMiddleware,
    zValidator('param', ZLessonGetParam),
    zValidator('query', ZLessonCommentsQuery),
    async (c) => {
      try {
        const { lessonId } = c.req.valid('param');
        const { cursor, limit = 10 } = c.req.valid('query');

        const result = await getLessonCommentsPaginated(lessonId, { cursor, limit });

        return c.json({ success: true, data: result }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to get lesson comments');
      }
    }
  )
  .post(
    '/:lessonId/comment',
    authMiddleware,
    courseMemberMiddleware,
    zValidator('param', ZLessonGetParam),
    zValidator('json', ZLessonCommentCreate),
    async (c) => {
      try {
        const user = c.get('user')!;
        const courseId = c.req.param('courseId')!;
        const { lessonId } = c.req.valid('param');
        const { comment } = c.req.valid('json');

        const groupMemberId = await resolveCourseGroupMemberId(courseId, user.id, user.email);
        if (!groupMemberId) {
          return c.json({ success: false, error: 'User is not a member of this course' }, 403);
        }

        const commentData = await createLessonCommentService(lessonId, groupMemberId, comment);

        return c.json({ success: true, data: commentData }, 201);
      } catch (error) {
        return handleError(c, error, 'Failed to create lesson comment');
      }
    }
  )
  .put(
    '/comment/:commentId',
    authMiddleware,
    lessonCommentAuthorOrTeamMiddleware,
    zValidator('param', ZLessonCommentGetParam),
    zValidator('json', ZLessonCommentUpdate),
    async (c) => {
      try {
        const { commentId } = c.req.valid('param');
        const { comment } = c.req.valid('json');
        const updated = await updateLessonCommentService(Number(commentId), comment);

        return c.json({ success: true, data: updated }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to update lesson comment');
      }
    }
  )
  .delete(
    '/comment/:commentId',
    authMiddleware,
    lessonCommentAuthorOrTeamMiddleware,
    zValidator('param', ZLessonCommentGetParam),
    async (c) => {
      try {
        const { commentId } = c.req.valid('param');
        const comment = await deleteLessonCommentService(Number(commentId));

        return c.json({ success: true, data: comment }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to delete lesson comment');
      }
    }
  )
  // Lesson Completion routes
  .get(
    '/:lessonId/completion',
    authMiddleware,
    courseMemberMiddleware,
    zValidator('param', ZLessonGetParam),
    async (c) => {
      try {
        const user = c.get('user')!;
        const { lessonId } = c.req.valid('param');

        const completion = await getLessonCompletionService(lessonId, user.id);

        return c.json({ success: true, data: completion }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to get lesson completion');
      }
    }
  )
  .put(
    '/:lessonId/completion',
    authMiddleware,
    courseMemberMiddleware,
    zValidator('param', ZLessonGetParam),
    zValidator('json', ZLessonCompletionUpdate),
    async (c) => {
      try {
        const user = c.get('user')!;
        const courseId = c.req.param('courseId')!;
        const { lessonId } = c.req.valid('param');
        const { isComplete } = c.req.valid('json');

        await assertEnrolledStudentContentAccess({
          courseId,
          profileId: user.id,
          contentId: lessonId,
          type: ContentType.Lesson
        });

        const completion = await upsertLessonCompletionService(lessonId, user.id, isComplete);

        if (isComplete) {
          void evaluateCourseCertification(courseId, user.id).catch((certError) => {
            console.error('Failed to evaluate course certification after lesson completion:', certError);
          });
        }

        return c.json({ success: true, data: completion }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to update lesson completion');
      }
    }
  )
  .get(
    '/:lessonId/watch-progress',
    authMiddleware,
    courseMemberMiddleware,
    zValidator('param', ZLessonGetParam),
    async (c) => {
      try {
        const user = c.get('user')!;
        const courseId = c.req.param('courseId')!;
        const { lessonId } = c.req.valid('param');

        await assertEnrolledStudentContentAccess({
          courseId,
          profileId: user.id,
          contentId: lessonId,
          type: ContentType.Lesson
        });

        const watchProgress = await getLessonWatchProgressService(lessonId, user.id);

        return c.json({ success: true, data: watchProgress }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to get lesson watch progress');
      }
    }
  )
  .put(
    '/:lessonId/watch-progress',
    authMiddleware,
    courseMemberMiddleware,
    zValidator('param', ZLessonGetParam),
    zValidator('json', ZUpdateLessonWatchProgress),
    async (c) => {
      try {
        const user = c.get('user')!;
        const courseId = c.req.param('courseId')!;
        const { lessonId } = c.req.valid('param');
        const beat = c.req.valid('json');

        await assertEnrolledStudentContentAccess({
          courseId,
          profileId: user.id,
          contentId: lessonId,
          type: ContentType.Lesson
        });

        const watchProgress = await updateLessonWatchProgressService(lessonId, user.id, beat);

        if (watchProgress.didJustComplete) {
          void evaluateCourseCertification(courseId, user.id).catch((certError) => {
            console.error('Failed to evaluate course certification after video watch:', certError);
          });
        }

        return c.json({ success: true, data: watchProgress }, 200);
      } catch (error) {
        return handleError(c, error, 'Failed to update lesson watch progress');
      }
    }
  )
  /**
   * GET /course/:courseId/lesson/:lessonId/history
   * Gets lesson version history for a lesson and locale
   * Query params: locale (required), endRange (optional, default 9)
   * Requires authentication and course membership
   */
  .get(
    '/:lessonId/history',
    authMiddleware,
    courseMemberMiddleware,
    zValidator('param', ZLessonHistoryParam),
    zValidator('query', ZLessonHistoryQuery),
    async (c) => {
      try {
        const { lessonId } = c.req.valid('param');
        const { locale, endRange } = c.req.valid('query');
        const history = await getLessonHistoryService(lessonId, locale, endRange);

        return c.json(
          {
            success: true,
            data: history
          },
          200
        );
      } catch (error) {
        return handleError(c, error, 'Failed to fetch lesson history');
      }
    }
  )
  // PDF download route (existing)
  .post('/download/pdf', courseMemberMiddleware, zValidator('json', ZLessonDownloadContent), async (c) => {
    const validatedData = c.req.valid('json');

    const pdfBuffer = await generateLessonPdf(validatedData);

    c.header('Content-Type', 'application/pdf');
    return c.body(
      new ReadableStream({
        start(controller) {
          controller.enqueue(pdfBuffer);
          controller.close();
        }
      })
    );
  })
  .route('/:lessonId/language', lessonLanguageRouter);
