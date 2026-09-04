import { BaseApiWithErrors, classroomio } from '$lib/utils/services/api';
import type {
  CreateSeanceRequest,
  CreateSeanceRuleRequest,
  DeleteSeanceRequest,
  DeleteSeanceRuleRequest,
  ListSeanceRulesRequest,
  ListTimetableRequest,
  SeanceItem,
  SeanceRuleItem,
  UpdateSeanceRequest,
  UpdateSeanceRuleRequest
} from '../utils/types';
import { ZCreateSeance, ZCreateSeanceRule, ZUpdateSeance } from '@cio/utils/validation/timetable';
import type { TCreateSeance, TCreateSeanceRule, TUpdateSeance } from '@cio/utils/validation/timetable';

import { mapZodErrorsToTranslations } from '$lib/utils/validation';
import { snackbar } from '$features/ui/snackbar/store';

/**
 * The timetable: a rule that generates séances, and the séances that exist.
 *
 * Every hour travels as wall-clock text. Nothing here builds a `Date` to send,
 * and nothing parses one on the way back — the server stores what the corridor
 * clock says (§ 5.2).
 */
class TimetableApi extends BaseApiWithErrors {
  seances = $state<SeanceItem[]>([]);
  rules = $state<SeanceRuleItem[]>([]);

  async list(query: { from: string; to: string; cohortId?: string; teacherProfileId?: string }) {
    return this.execute<ListTimetableRequest>({
      requestFn: () => classroomio.timetable.$get({ query }),
      logContext: 'reading the timetable',
      onSuccess: (response) => {
        this.seances = response.data;
      },
      onError: () => {
        snackbar.error('snackbar.timetable.fetch_failed');
      }
    });
  }

  async listRules(cohortId?: string) {
    return this.execute<ListSeanceRulesRequest>({
      requestFn: () => classroomio.timetable.rules.$get({ query: cohortId ? { cohortId } : {} }),
      logContext: 'listing the recurring slots',
      onSuccess: (response) => {
        this.rules = response.data;
      },
      onError: () => {
        snackbar.error('snackbar.timetable.fetch_failed');
      }
    });
  }

  async create(fields: TCreateSeance): Promise<boolean> {
    const parsed = ZCreateSeance.safeParse(fields);
    if (!parsed.success) {
      this.errors = mapZodErrorsToTranslations(parsed.error);
      return false;
    }

    let created = false;

    await this.execute<CreateSeanceRequest>({
      requestFn: () => classroomio.timetable.$post({ json: parsed.data }),
      logContext: 'creating a séance',
      onSuccess: () => {
        created = true;
        snackbar.success('snackbar.timetable.created');
      },
      onError: () => {
        snackbar.error('snackbar.timetable.save_failed');
      }
    });

    return created;
  }

  async update(seanceId: string, fields: TUpdateSeance): Promise<boolean> {
    const parsed = ZUpdateSeance.safeParse(fields);
    if (!parsed.success) {
      this.errors = mapZodErrorsToTranslations(parsed.error);
      return false;
    }

    let updated = false;

    await this.execute<UpdateSeanceRequest>({
      requestFn: () => classroomio.timetable[':seanceId'].$put({ param: { seanceId }, json: parsed.data }),
      logContext: 'updating a séance',
      onSuccess: () => {
        updated = true;
        snackbar.success('snackbar.timetable.updated');
      },
      onError: () => {
        snackbar.error('snackbar.timetable.save_failed');
      }
    });

    return updated;
  }

  /**
   * Cancels a séance — « cette séance » or « toute la série ». The scope is
   * always sent, never inferred: guessing it would delete a term's worth of
   * hours on a click meant for one.
   */
  async remove(seanceId: string, scope: 'this' | 'series'): Promise<boolean> {
    let removed = false;

    await this.execute<DeleteSeanceRequest>({
      requestFn: () => classroomio.timetable[':seanceId'].$delete({ param: { seanceId }, query: { scope } }),
      logContext: 'deleting a séance',
      onSuccess: () => {
        removed = true;
        snackbar.success(scope === 'series' ? 'snackbar.timetable.series_deleted' : 'snackbar.timetable.deleted');
      },
      onError: () => {
        snackbar.error('snackbar.timetable.save_failed');
      }
    });

    return removed;
  }

  /** Creating a rule writes its séances at once; the count comes back and is shown. */
  async createRule(fields: TCreateSeanceRule): Promise<number> {
    const parsed = ZCreateSeanceRule.safeParse(fields);
    if (!parsed.success) {
      this.errors = mapZodErrorsToTranslations(parsed.error);
      return 0;
    }

    let created = 0;

    await this.execute<CreateSeanceRuleRequest>({
      requestFn: () => classroomio.timetable.rules.$post({ json: parsed.data }),
      logContext: 'creating a recurring slot',
      onSuccess: (response) => {
        created = response.data.created;
        snackbar.success('snackbar.timetable.rule_created');
      },
      onError: (result) => {
        snackbar.error(
          typeof result !== 'string' && result.code === 'SEANCE_RULE_EMPTY'
            ? 'snackbar.timetable.rule_empty'
            : 'snackbar.timetable.save_failed'
        );
      }
    });

    return created;
  }

  async updateRule(ruleId: string, fields: TCreateSeanceRule): Promise<boolean> {
    const parsed = ZCreateSeanceRule.safeParse(fields);
    if (!parsed.success) {
      this.errors = mapZodErrorsToTranslations(parsed.error);
      return false;
    }

    let updated = false;

    await this.execute<UpdateSeanceRuleRequest>({
      requestFn: () => classroomio.timetable.rules[':ruleId'].$put({ param: { ruleId }, json: parsed.data }),
      logContext: 'updating a recurring slot',
      onSuccess: () => {
        updated = true;
        snackbar.success('snackbar.timetable.rule_updated');
      },
      onError: () => {
        snackbar.error('snackbar.timetable.save_failed');
      }
    });

    return updated;
  }

  async removeRule(ruleId: string): Promise<boolean> {
    let removed = false;

    await this.execute<DeleteSeanceRuleRequest>({
      requestFn: () => classroomio.timetable.rules[':ruleId'].$delete({ param: { ruleId } }),
      logContext: 'deleting a recurring slot',
      onSuccess: () => {
        removed = true;
        snackbar.success('snackbar.timetable.rule_deleted');
      },
      onError: () => {
        snackbar.error('snackbar.timetable.save_failed');
      }
    });

    return removed;
  }
}

export const timetableApi = new TimetableApi();
