import { BaseApiWithErrors, classroomio } from '$lib/utils/services/api';
import type {
  ClassGroupItem,
  CreateSeanceAttachmentRequest,
  DeleteSeanceAttachmentRequest,
  ListSeanceAttachmentsRequest,
  SeanceAttachmentItem,
  ClassGroupMemberItem,
  CreateClassGroupRequest,
  CreateSeanceRequest,
  CreateSeanceRuleRequest,
  DeleteSeanceRequest,
  DeleteSeanceRuleRequest,
  DeleteClassGroupRequest,
  ListClassGroupMembersRequest,
  ListClassGroupsRequest,
  ListSeanceRulesRequest,
  ListTimetableRequest,
  SeanceItem,
  SeanceRuleItem,
  SetClassGroupMembersRequest,
  UpdateSeanceRequest,
  UpdateSeanceRuleRequest
} from '../utils/types';
import {
  ZCreateClassGroup,
  ZCreateSeance,
  ZCreateSeanceAttachment,
  ZCreateSeanceRule,
  ZUpdateSeance
} from '@cio/utils/validation/timetable';
import type {
  TCreateClassGroup,
  TCreateSeanceAttachment,
  TCreateSeance,
  TCreateSeanceRule,
  TUpdateSeance
} from '@cio/utils/validation/timetable';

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
  /** Les groupes de toutes les classes : la modale y puise, l'écran de gestion aussi. */
  groups = $state<ClassGroupItem[]>([]);
  /** La composition du groupe ouvert, jamais celle de tous — on n'en montre qu'un à la fois. */
  groupMembers = $state<ClassGroupMemberItem[]>([]);
  /** Ce qui est déposé sur la séance ouverte. */
  attachments = $state<SeanceAttachmentItem[]>([]);

  async listAttachments(seanceId: string) {
    return this.execute<ListSeanceAttachmentsRequest>({
      requestFn: () => classroomio.timetable[':seanceId'].attachments.$get({ param: { seanceId } }),
      logContext: 'reading what is attached to a séance',
      onSuccess: (response) => {
        this.attachments = response.data;
      },
      onError: () => {
        this.attachments = [];
      }
    });
  }

  /**
   * Dépose une pièce jointe.
   *
   * Le serveur détache la séance au passage — ce qui la soustrait aux
   * déplacements futurs du créneau. L'écran le dit avant, pas après.
   */
  async attach(seanceId: string, fields: TCreateSeanceAttachment): Promise<boolean> {
    const parsed = ZCreateSeanceAttachment.safeParse(fields);
    if (!parsed.success) {
      this.errors = mapZodErrorsToTranslations(parsed.error);
      return false;
    }

    let attached = false;

    await this.execute<CreateSeanceAttachmentRequest>({
      requestFn: () => classroomio.timetable[':seanceId'].attachments.$post({ param: { seanceId }, json: parsed.data }),
      logContext: 'attaching to a séance',
      onSuccess: () => {
        attached = true;
        snackbar.success('snackbar.timetable.attached');
      },
      onError: (result) => {
        if (typeof result === 'string') {
          snackbar.error(result);
          return;
        }
        snackbar.error('snackbar.timetable.attach_failed');
      }
    });

    if (attached) await this.listAttachments(seanceId);

    return attached;
  }

  async detach(seanceId: string, attachmentId: string): Promise<boolean> {
    let removed = false;

    await this.execute<DeleteSeanceAttachmentRequest>({
      requestFn: () =>
        classroomio.timetable[':seanceId'].attachments[':attachmentId'].$delete({
          param: { seanceId, attachmentId }
        }),
      logContext: 'removing an attachment',
      onSuccess: () => {
        removed = true;
      },
      onError: () => {
        snackbar.error('snackbar.timetable.attach_failed');
      }
    });

    if (removed) await this.listAttachments(seanceId);

    return removed;
  }

  async listGroups(cohortId?: string) {
    return this.execute<ListClassGroupsRequest>({
      requestFn: () => classroomio.timetable.groups.$get({ query: cohortId ? { cohortId } : {} }),
      logContext: 'listing the class groups',
      onSuccess: (response) => {
        this.groups = response.data;
      },
      onError: () => {
        snackbar.error('snackbar.timetable.fetch_failed');
      }
    });
  }

  async createGroup(fields: TCreateClassGroup): Promise<boolean> {
    const parsed = ZCreateClassGroup.safeParse(fields);
    if (!parsed.success) {
      this.errors = mapZodErrorsToTranslations(parsed.error);
      return false;
    }

    let created = false;

    await this.execute<CreateClassGroupRequest>({
      requestFn: () => classroomio.timetable.groups.$post({ json: parsed.data }),
      logContext: 'creating a class group',
      onSuccess: () => {
        created = true;
        snackbar.success('snackbar.timetable.group_created');
      },
      onError: (result) => {
        if (typeof result === 'string') {
          snackbar.error(result);
          return;
        }
        snackbar.error('snackbar.timetable.group_failed');
      }
    });

    if (created) await this.listGroups();

    return created;
  }

  /**
   * Supprime un groupe.
   *
   * Les séances qui le visaient redeviennent des séances de classe entière :
   * une heure posée reste posée, même quand le découpage change.
   */
  async removeGroup(groupId: string): Promise<boolean> {
    let removed = false;

    await this.execute<DeleteClassGroupRequest>({
      requestFn: () => classroomio.timetable.groups[':groupId'].$delete({ param: { groupId } }),
      logContext: 'deleting a class group',
      onSuccess: () => {
        removed = true;
        snackbar.success('snackbar.timetable.group_removed');
      },
      onError: () => {
        snackbar.error('snackbar.timetable.group_failed');
      }
    });

    if (removed) await this.listGroups();

    return removed;
  }

  async listGroupMembers(groupId: string) {
    return this.execute<ListClassGroupMembersRequest>({
      requestFn: () => classroomio.timetable.groups[':groupId'].members.$get({ param: { groupId } }),
      logContext: 'reading a class group',
      onSuccess: (response) => {
        this.groupMembers = response.data;
      },
      onError: () => {
        snackbar.error('snackbar.timetable.fetch_failed');
      }
    });
  }

  /** La composition en entier : ce que l'écran montre est ce qu'il envoie. */
  async setGroupMembers(groupId: string, profileIds: string[]): Promise<boolean> {
    let saved = false;

    await this.execute<SetClassGroupMembersRequest>({
      requestFn: () =>
        classroomio.timetable.groups[':groupId'].members.$put({ param: { groupId }, json: { profileIds } }),
      logContext: 'setting the class group members',
      onSuccess: () => {
        saved = true;
        snackbar.success('snackbar.timetable.group_saved');
      },
      onError: (result) => {
        if (typeof result === 'string') {
          snackbar.error(result);
          return;
        }
        snackbar.error('snackbar.timetable.group_failed');
      }
    });

    if (saved) await this.listGroups();

    return saved;
  }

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
