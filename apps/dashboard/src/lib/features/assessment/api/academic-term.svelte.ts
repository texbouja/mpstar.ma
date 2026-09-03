import { BaseApiWithErrors, classroomio } from '$lib/utils/services/api';
import type {
  AcademicTermItem,
  AssessmentMutationFailure,
  CreateAcademicTermRequest,
  DeleteAcademicTermRequest,
  ListAcademicTermsRequest,
  UpdateAcademicTermRequest
} from '../utils/types';
import type { TCreateAcademicTerm, TUpdateAcademicTerm } from '@cio/utils/validation/assessment';
import { ZCreateAcademicTerm, ZUpdateAcademicTerm } from '@cio/utils/validation/assessment';

import { mapZodErrorsToTranslations } from '$lib/utils/validation';
import { snackbar } from '$features/ui/snackbar/store';

/**
 * The academic terms of the organization.
 *
 * `currentTermId` is held next to the list rather than computed here: the
 * service owns the fact, so a page that shows a term as current cannot disagree
 * with one that bounds a reading by it.
 */
class AcademicTermApi extends BaseApiWithErrors {
  terms = $state<AcademicTermItem[]>([]);
  currentTermId = $state<string | null>(null);

  async list() {
    return this.execute<ListAcademicTermsRequest>({
      requestFn: () => classroomio.assessment.terms.$get(),
      logContext: 'listing academic terms',
      onSuccess: (response) => {
        this.terms = response.data.terms;
        this.currentTermId = response.data.currentTermId;
      },
      onError: () => {
        snackbar.error('snackbar.academic_term.fetch_failed');
      }
    });
  }

  async create(fields: TCreateAcademicTerm): Promise<boolean> {
    const parsed = ZCreateAcademicTerm.safeParse(fields);
    if (!parsed.success) {
      this.errors = mapZodErrorsToTranslations(parsed.error);
      return false;
    }

    let created = false;

    await this.execute<CreateAcademicTermRequest>({
      requestFn: () => classroomio.assessment.terms.$post({ json: parsed.data }),
      logContext: 'creating an academic term',
      onSuccess: () => {
        created = true;
        snackbar.success('snackbar.academic_term.created');
      },
      onError: (result) => this.reportMutationError(result)
    });

    if (created) {
      await this.list();
    }

    return created;
  }

  async update(termId: string, fields: TUpdateAcademicTerm): Promise<boolean> {
    const parsed = ZUpdateAcademicTerm.safeParse(fields);
    if (!parsed.success) {
      this.errors = mapZodErrorsToTranslations(parsed.error);
      return false;
    }

    let updated = false;

    await this.execute<UpdateAcademicTermRequest>({
      requestFn: () => classroomio.assessment.terms[':termId'].$put({ param: { termId }, json: parsed.data }),
      logContext: 'updating an academic term',
      onSuccess: () => {
        updated = true;
        snackbar.success('snackbar.academic_term.updated');
      },
      onError: (result) => this.reportMutationError(result)
    });

    if (updated) {
      await this.list();
    }

    return updated;
  }

  async remove(termId: string): Promise<boolean> {
    let removed = false;

    await this.execute<DeleteAcademicTermRequest>({
      requestFn: () => classroomio.assessment.terms[':termId'].$delete({ param: { termId } }),
      logContext: 'deleting an academic term',
      onSuccess: () => {
        removed = true;
        snackbar.success('snackbar.academic_term.deleted');
      },
      onError: (result) => this.reportMutationError(result)
    });

    if (removed) {
      await this.list();
    }

    return removed;
  }

  /**
   * Reports a refused write. An overlap gets its own message because the screen
   * names the conflicting period before sending; anything else — a 403, a 404 —
   * still shows something rather than falling silent.
   */
  private reportMutationError(result: AssessmentMutationFailure | string) {
    if (typeof result === 'string') {
      snackbar.error(result);
      return;
    }

    if (result.code === 'ACADEMIC_TERM_OVERLAP') {
      snackbar.error('snackbar.academic_term.overlap');
      return;
    }

    snackbar.error('snackbar.academic_term.save_failed');
  }
}

export const academicTermApi = new AcademicTermApi();
