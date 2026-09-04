import { BaseApiWithErrors, classroomio } from '$lib/utils/services/api';
import type {
  AssessmentLedger,
  AssessmentMessage,
  AssessmentLedgerRequest,
  AssessmentListItem,
  AssessmentMutationFailure,
  AssessmentResultItem,
  CreateAssessmentRequest,
  DeleteAssessmentMessageRequest,
  DeleteAssessmentRequest,
  ListAssessmentMessagesRequest,
  ListAssessmentResultsRequest,
  ListAssessmentsRequest,
  PostAssessmentMessageRequest,
  ReportAssessmentResultsRequest,
  UpdateAssessmentRequest
} from '../utils/types';
import type {
  GetAudienceRequest,
  OrganizationAudienceMember,
  OrganizationAudienceSuccess
} from '$features/org/utils/types';
import type { TCreateAssessment, TReportResults, TUpdateAssessment } from '@cio/utils/validation/assessment';
import {
  ZCreateAssessment,
  ZPostAssessmentMessage,
  ZReportResults,
  ZUpdateAssessment
} from '@cio/utils/validation/assessment';

import { mapZodErrorsToTranslations } from '$lib/utils/validation';
import { snackbar } from '$features/ui/snackbar/store';

const EMPTY_LEDGER: AssessmentLedger = { assessments: [], results: [] };

/**
 * How many audience members one roster request asks for. The picker walks every
 * page, so this is a round-trip size, never a ceiling on the class: a centre of
 * 500 is one request, and a larger one simply takes a second.
 */
const ROSTER_PAGE_SIZE = 1000;

/**
 * The grading ledger. Reads and writes `assessment` / `assessment_result`
 * through the RPC client; every business refusal ({ success: false }) is turned
 * into a message, never swallowed (prd/scolarite/README.md § Pièges connus).
 */
class AssessmentApi extends BaseApiWithErrors {
  assessments = $state<AssessmentListItem[]>([]);
  results = $state<AssessmentResultItem[]>([]);
  /** The thread carried by the paper being read — demandes de rectification and answers. */
  messages = $state<AssessmentMessage[]>([]);
  ledger = $state<AssessmentLedger>(EMPTY_LEDGER);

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

  async loadLedger() {
    return this.execute<AssessmentLedgerRequest>({
      requestFn: () => classroomio.assessment.ledger.$get(),
      logContext: 'loading the assessment ledger',
      onSuccess: (response) => {
        this.ledger = response.data;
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

  /**
   * Deletes a paper. The route is behind `assessment:delete` (ADMIN only) and
   * the marks cascade with it, so the screen confirms first — this method is
   * only ever called from that confirmation.
   */
  async remove(assessmentId: string): Promise<boolean> {
    let removed = false;

    await this.execute<DeleteAssessmentRequest>({
      requestFn: () => classroomio.assessment[':assessmentId'].$delete({ param: { assessmentId } }),
      logContext: 'deleting assessment',
      onSuccess: () => {
        removed = true;
        snackbar.success('snackbar.assessment.deleted');
      },
      onError: (result) => this.reportMutationError(result, 'snackbar.assessment.delete_failed')
    });

    if (removed) {
      await this.list();
    }

    return removed;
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
      onSuccess: () => {
        reported = true;
        snackbar.success('snackbar.assessment.results_reported');
      },
      onError: (result) => this.reportMutationError(result, 'snackbar.assessment.results_save_failed')
    });

    if (reported) {
      // The report route answers with the bare rows; re-read so the grid keeps
      // the student names the list route joins in.
      await this.listResults(assessmentId);
    }

    return reported;
  }

  /**
   * The pool the report grid adds rows from: the organization's audience, which
   * a TUTOR may read (invariant 2 keeps STAFF out of that endpoint, and STAFF
   * never reports marks anyway). The audience is imported and maintained through
   * its own screens; nothing is seeded here.
   *
   * Members still only invited — no profile row yet — are returned rather than
   * filtered: a mark needs a real `profile_id`, so the picker shows them as
   * pending instead of leaving a freshly imported class look empty.
   */
  async roster(search: string): Promise<OrganizationAudienceMember[]> {
    const trimmed = search.trim();
    const firstPage = await this.rosterPage(1, trimmed);
    if (!firstPage) return [];

    const members = [...firstPage.data];
    const { totalPages } = firstPage.pagination;

    for (let page = 2; page <= totalPages; page++) {
      const nextPage = await this.rosterPage(page, trimmed);
      if (!nextPage) break;

      members.push(...nextPage.data);
    }

    return members;
  }

  /**
   * One page of the audience, or `null` when the request was refused. Kept
   * separate so `roster` can walk the pages: reading only the first one would
   * silently hide every student past it, with nothing in the UI to say so.
   */
  private async rosterPage(page: number, search: string): Promise<OrganizationAudienceSuccess | null> {
    const query = {
      page: String(page),
      limit: String(ROSTER_PAGE_SIZE),
      sortBy: 'name' as const,
      sortOrder: 'asc' as const,
      ...(search ? { search } : {})
    };

    const response = await this.execute<GetAudienceRequest>({
      requestFn: () => classroomio.organization.audience.$get({ query }),
      logContext: 'loading the assessment roster',
      onError: () => {
        snackbar.error('snackbar.assessment.roster_failed');
      }
    });

    return response ?? null;
  }

  /**
   * Reports a refused mutation. A field error lands on the form; anything else —
   * a 403 from a STAFF trying to write a mark, a 404, a plan limit — still shows
   * a message rather than falling silent.
   */
  async listMessages(assessmentId: string) {
    return this.execute<ListAssessmentMessagesRequest>({
      requestFn: () => classroomio.assessment[':assessmentId'].messages.$get({ param: { assessmentId } }),
      logContext: 'listing the messages of an assessment',
      onSuccess: (response) => {
        this.messages = response.data;
      },
      onError: () => {
        snackbar.error('snackbar.assessment.messages_fetch_failed');
      }
    });
  }

  /**
   * What a teacher does instead of correcting: he says what he saw, and the
   * scolarité acts. The author is taken from the session server-side, never
   * sent from here.
   */
  async postMessage(assessmentId: string, content: string): Promise<boolean> {
    const parsed = ZPostAssessmentMessage.safeParse({ content });
    if (!parsed.success) {
      this.errors = mapZodErrorsToTranslations(parsed.error);
      return false;
    }

    let posted = false;

    await this.execute<PostAssessmentMessageRequest>({
      requestFn: () =>
        classroomio.assessment[':assessmentId'].messages.$post({ param: { assessmentId }, json: parsed.data }),
      logContext: 'posting a message on an assessment',
      onSuccess: (response) => {
        posted = true;
        this.messages = response.data;
        snackbar.success('snackbar.assessment.message_posted');
      },
      onError: (result) => this.reportMutationError(result, 'snackbar.assessment.message_failed')
    });

    return posted;
  }

  /** A message belongs to its author, and only he takes it back. */
  async deleteMessage(assessmentId: string, messageId: string): Promise<boolean> {
    let removed = false;

    await this.execute<DeleteAssessmentMessageRequest>({
      requestFn: () =>
        classroomio.assessment[':assessmentId'].messages[':messageId'].$delete({ param: { assessmentId, messageId } }),
      logContext: 'deleting a message of an assessment',
      onSuccess: (response) => {
        removed = true;
        this.messages = response.data;
        snackbar.success('snackbar.assessment.message_deleted');
      },
      onError: (result) => this.reportMutationError(result, 'snackbar.assessment.message_failed')
    });

    return removed;
  }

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
