import { BaseApiWithErrors, classroomio } from '$lib/utils/services/api';
import type {
  AssessmentListItem,
  AssessmentMutationFailure,
  AssessmentResultItem,
  CreateAssessmentRequest,
  ListAssessmentResultsRequest,
  ListAssessmentsRequest,
  ReportAssessmentResultsRequest,
  UpdateAssessmentRequest
} from '../utils/types';
import type { TCreateAssessment, TReportResults, TUpdateAssessment } from '@cio/utils/validation/assessment';
import { ZCreateAssessment, ZReportResults, ZUpdateAssessment } from '@cio/utils/validation/assessment';

import { mapZodErrorsToTranslations } from '$lib/utils/validation';
import { snackbar } from '$features/ui/snackbar/store';

/**
 * The grading ledger. Reads and writes `assessment` / `assessment_result`
 * through the RPC client; every business refusal ({ success: false }) is turned
 * into a message, never swallowed (prd/scolarite/README.md § Pièges connus).
 */
class AssessmentApi extends BaseApiWithErrors {
  assessments = $state<AssessmentListItem[]>([]);
  results = $state<AssessmentResultItem[]>([]);

  async list() {
    return this.execute<ListAssessmentsRequest>({
      requestFn: () => classroomio.assessment.$get(),
      logContext: 'listing assessments',
      onSuccess: (response) => {
        this.assessments = response.data;
      },
      onError: () => {
        snackbar.error('snackbar.assessment.fetch_failed');
      }
    });
  }

  async create(fields: TCreateAssessment): Promise<boolean> {
    const parsed = ZCreateAssessment.safeParse(fields);
    if (!parsed.success) {
      this.errors = mapZodErrorsToTranslations(parsed.error);
      return false;
    }

    let created = false;

    await this.execute<CreateAssessmentRequest>({
      requestFn: () => classroomio.assessment.$post({ json: parsed.data }),
      logContext: 'creating assessment',
      onSuccess: () => {
        created = true;
        snackbar.success('snackbar.assessment.created');
      },
      onError: (result) => this.reportMutationError(result, 'snackbar.assessment.save_failed')
    });

    if (created) {
      await this.list();
    }

    return created;
  }

  async update(assessmentId: string, fields: TUpdateAssessment): Promise<boolean> {
    const parsed = ZUpdateAssessment.safeParse(fields);
    if (!parsed.success) {
      this.errors = mapZodErrorsToTranslations(parsed.error);
      return false;
    }

    let updated = false;

    await this.execute<UpdateAssessmentRequest>({
      requestFn: () =>
        classroomio.assessment[':assessmentId'].$put({
          param: { assessmentId },
          json: parsed.data
        }),
      logContext: 'updating assessment',
      onSuccess: () => {
        updated = true;
        snackbar.success('snackbar.assessment.updated');
      },
      onError: (result) => this.reportMutationError(result, 'snackbar.assessment.save_failed')
    });

    if (updated) {
      await this.list();
    }

    return updated;
  }

  async listResults(assessmentId: string) {
    return this.execute<ListAssessmentResultsRequest>({
      requestFn: () => classroomio.assessment[':assessmentId'].results.$get({ param: { assessmentId } }),
      logContext: 'listing assessment results',
      onSuccess: (response) => {
        this.results = response.data;
      },
      onError: () => {
        snackbar.error('snackbar.assessment.results_fetch_failed');
      }
    });
  }

  async reportResults(assessmentId: string, fields: TReportResults): Promise<boolean> {
    const parsed = ZReportResults.safeParse(fields);
    if (!parsed.success) {
      this.errors = mapZodErrorsToTranslations(parsed.error);
      return false;
    }

    let reported = false;

    await this.execute<ReportAssessmentResultsRequest>({
      requestFn: () =>
        classroomio.assessment[':assessmentId'].results.$post({
          param: { assessmentId },
          json: parsed.data
        }),
      logContext: 'reporting assessment results',
      onSuccess: (response) => {
        reported = true;
        this.results = response.data;
        snackbar.success('snackbar.assessment.results_reported');
      },
      onError: (result) => this.reportMutationError(result, 'snackbar.assessment.results_save_failed')
    });

    return reported;
  }

  /**
   * Reports a refused mutation. A field error lands on the form; anything else —
   * a 403 from a STAFF trying to write a mark, a 404, a plan limit — still shows
   * a message rather than falling silent.
   */
  private reportMutationError(result: AssessmentMutationFailure | string, fallbackKey: string) {
    if (typeof result === 'string') {
      snackbar.error(result);
      return;
    }

    if (result.field && result.error) {
      this.errors[result.field] = result.error;
      return;
    }

    snackbar.error(fallbackKey);
  }
}

export const assessmentApi = new AssessmentApi();
