import { BaseApiWithErrors, classroomio } from '$lib/utils/services/api';
import type {
  CreateHomeworkRequest,
  GrantHomeworkExtensionRequest,
  GradeHomeworkRequest,
  HomeworkStatementInput,
  RevokeHomeworkExtensionRequest
} from '../utils/types';

import { presignApi } from './presign.svelte';
import { snackbar } from '$features/ui/snackbar/store';

/**
 * A devoir libre: publish a statement, collect files, mark afterwards.
 *
 * Nothing here mentions a question — the API creates the single FILE_UPLOAD
 * question that carries the upload, and no screen ever shows it.
 */
export class HomeworkApi extends BaseApiWithErrors {
  createdId = $state<string | null>(null);

  /** Uploads a file through the presigned chain and returns what to persist. */
  async uploadDocument(file: File): Promise<HomeworkStatementInput | null> {
    const presigned = await presignApi.getDocumentUploadUrl(file.name, file.type, file.size);
    if (!presigned) return null;

    const uploaded = await fetch(presigned.url, { method: 'PUT', body: file, headers: { 'Content-Type': file.type } });
    if (!uploaded.ok) {
      snackbar.error('snackbar.course.upload_failed');
      return null;
    }

    return { type: 'file', fileKey: presigned.fileKey, fileName: file.name, mimeType: file.type, size: file.size };
  }

  async create(
    courseId: string,
    fields: {
      title: string;
      dueBy?: string;
      enforceDueBy?: boolean;
      statement?: HomeworkStatementInput;
      sectionId?: string;
      order?: number;
    }
  ) {
    this.createdId = null;

    await this.execute<CreateHomeworkRequest>({
      requestFn: () => classroomio.course[':courseId'].homework.$post({ param: { courseId }, json: fields }),
      logContext: 'creating homework',
      onSuccess: (response) => {
        if (response.data) {
          this.createdId = response.data.id;
          this.success = true;
        }
      },
      onError: () => snackbar.error('snackbar.course.homework_create_failed')
    });

    return this.createdId;
  }

  /** The three fields of a correction: a mark out of 20, an appreciation, the annotated copy. */
  async grade(
    courseId: string,
    exerciseId: string,
    submissionId: string,
    fields: {
      total?: number | null;
      feedback?: string | null;
      feedbackFile?: { fileKey: string; fileName: string; mimeType?: string; size?: number } | null;
    }
  ) {
    await this.execute<GradeHomeworkRequest>({
      requestFn: () =>
        classroomio.course[':courseId'].homework[':exerciseId'].submission[':submissionId'].grade.$put({
          param: { courseId, exerciseId, submissionId },
          json: fields
        }),
      logContext: 'grading homework',
      onSuccess: () => {
        this.success = true;
        snackbar.success('snackbar.course.homework_graded');
      },
      onError: () => snackbar.error('snackbar.course.homework_grade_failed')
    });
  }

  async grantExtension(courseId: string, exerciseId: string, profileId: string, extendedUntil: string) {
    await this.execute<GrantHomeworkExtensionRequest>({
      requestFn: () =>
        classroomio.course[':courseId'].homework[':exerciseId'].extension.$post({
          param: { courseId, exerciseId },
          json: { profileId, extendedUntil }
        }),
      logContext: 'granting homework extension',
      onSuccess: () => {
        this.success = true;
        snackbar.success('snackbar.course.homework_extended');
      },
      onError: () => snackbar.error('snackbar.course.homework_extend_failed')
    });
  }

  async revokeExtension(courseId: string, exerciseId: string, profileId: string) {
    await this.execute<RevokeHomeworkExtensionRequest>({
      requestFn: () =>
        classroomio.course[':courseId'].homework[':exerciseId'].extension[':profileId'].$delete({
          param: { courseId, exerciseId, profileId }
        }),
      logContext: 'revoking homework extension'
    });
  }
}

export const homeworkApi = new HomeworkApi();
