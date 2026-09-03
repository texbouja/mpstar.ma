import { BaseApiWithErrors, classroomio } from '$lib/utils/services/api';
import type {
  AssessmentMutationFailure,
  CreateSubjectRequest,
  DeleteSubjectRequest,
  ListSubjectsRequest,
  ReorderSubjectsRequest,
  SubjectItem,
  UpdateSubjectRequest
} from '../utils/types';
import type { TCreateSubject, TUpdateSubject } from '@cio/utils/validation/assessment';
import { ZCreateSubject, ZUpdateSubject } from '@cio/utils/validation/assessment';

import { mapZodErrorsToTranslations } from '$lib/utils/validation';
import { snackbar } from '$features/ui/snackbar/store';

/** The subjects the organization teaches. */
class SubjectApi extends BaseApiWithErrors {
  subjects = $state<SubjectItem[]>([]);

  async list() {
    return this.execute<ListSubjectsRequest>({
      requestFn: () => classroomio.assessment.subjects.$get(),
      logContext: 'listing subjects',
      onSuccess: (response) => {
        this.subjects = response.data;
      },
      onError: () => {
        snackbar.error('snackbar.subject.fetch_failed');
      }
    });
  }

  async create(fields: TCreateSubject): Promise<boolean> {
    const parsed = ZCreateSubject.safeParse(fields);
    if (!parsed.success) {
      this.errors = mapZodErrorsToTranslations(parsed.error);
      return false;
    }

    let created = false;

    await this.execute<CreateSubjectRequest>({
      requestFn: () => classroomio.assessment.subjects.$post({ json: parsed.data }),
      logContext: 'creating a subject',
      onSuccess: () => {
        created = true;
        snackbar.success('snackbar.subject.created');
      },
      onError: (result) => this.reportMutationError(result)
    });

    if (created) {
      await this.list();
    }

    return created;
  }

  async update(subjectId: string, fields: TUpdateSubject): Promise<boolean> {
    const parsed = ZUpdateSubject.safeParse(fields);
    if (!parsed.success) {
      this.errors = mapZodErrorsToTranslations(parsed.error);
      return false;
    }

    let updated = false;

    await this.execute<UpdateSubjectRequest>({
      requestFn: () => classroomio.assessment.subjects[':subjectId'].$put({ param: { subjectId }, json: parsed.data }),
      logContext: 'updating a subject',
      onSuccess: () => {
        updated = true;
        snackbar.success('snackbar.subject.updated');
      },
      onError: (result) => this.reportMutationError(result)
    });

    if (updated) {
      await this.list();
    }

    return updated;
  }

  async remove(subjectId: string): Promise<boolean> {
    let removed = false;

    await this.execute<DeleteSubjectRequest>({
      requestFn: () => classroomio.assessment.subjects[':subjectId'].$delete({ param: { subjectId } }),
      logContext: 'deleting a subject',
      onSuccess: () => {
        removed = true;
        snackbar.success('snackbar.subject.deleted');
      },
      onError: (result) => this.reportMutationError(result)
    });

    if (removed) {
      await this.list();
    }

    return removed;
  }

  /**
   * Moves one subject by one place. The route wants the whole order, so the
   * screen sends the list it is showing: the server refuses anything partial,
   * which is what keeps two tabs from writing halves of an order.
   */
  async move(subjectId: string, direction: -1 | 1): Promise<boolean> {
    const currentIndex = this.subjects.findIndex((subject) => subject.id === subjectId);
    const targetIndex = currentIndex + direction;
    if (currentIndex === -1 || targetIndex < 0 || targetIndex >= this.subjects.length) return false;

    const reordered = this.subjects.map((subject) => subject.id);
    [reordered[currentIndex], reordered[targetIndex]] = [reordered[targetIndex], reordered[currentIndex]];

    let moved = false;

    await this.execute<ReorderSubjectsRequest>({
      requestFn: () => classroomio.assessment.subjects.reorder.$post({ json: { subjectIds: reordered } }),
      logContext: 'reordering the subjects',
      onSuccess: (response) => {
        moved = true;
        this.subjects = response.data;
      },
      onError: (result) => this.reportMutationError(result)
    });

    return moved;
  }

  /** A duplicate name lands on the field; anything else still shows a message rather than falling silent. */
  private reportMutationError(result: AssessmentMutationFailure | string) {
    if (typeof result === 'string') {
      snackbar.error(result);
      return;
    }

    if (result.field && result.error) {
      this.errors[result.field] = result.error;
      return;
    }

    snackbar.error('snackbar.subject.save_failed');
  }
}

export const subjectApi = new SubjectApi();
