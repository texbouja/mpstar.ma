import { BaseApiWithErrors, classroomio } from '$lib/utils/services/api';
import type {
  CreateSeanceRequest,
  DeleteSeanceRequest,
  DuplicateWeekRequest,
  ListTimetableRequest,
  SeanceItem,
  UpdateSeanceRequest
} from '../utils/types';
import { ZCreateSeance, ZDuplicateWeek, ZUpdateSeance } from '@cio/utils/validation/timetable';
import type { TCreateSeance, TDuplicateWeek, TUpdateSeance } from '@cio/utils/validation/timetable';

import { mapZodErrorsToTranslations } from '$lib/utils/validation';
import { snackbar } from '$features/ui/snackbar/store';

/**
 * The timetable. Reads a window of séances and writes them one at a time —
 * except « duplicate the week », which is the only bulk gesture and says how
 * many lines it wrote.
 */
class TimetableApi extends BaseApiWithErrors {
  seances = $state<SeanceItem[]>([]);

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

  async remove(seanceId: string): Promise<boolean> {
    let removed = false;

    await this.execute<DeleteSeanceRequest>({
      requestFn: () => classroomio.timetable[':seanceId'].$delete({ param: { seanceId } }),
      logContext: 'deleting a séance',
      onSuccess: () => {
        removed = true;
        snackbar.success('snackbar.timetable.deleted');
      },
      onError: () => {
        snackbar.error('snackbar.timetable.save_failed');
      }
    });

    return removed;
  }

  /**
   * Writes the week again on the following ones. The count comes back from the
   * server and is shown: an action that produced twenty lines must not look like
   * one that produced none.
   */
  async duplicateWeek(fields: TDuplicateWeek): Promise<number> {
    const parsed = ZDuplicateWeek.safeParse(fields);
    if (!parsed.success) {
      this.errors = mapZodErrorsToTranslations(parsed.error);
      return 0;
    }

    let created = 0;

    await this.execute<DuplicateWeekRequest>({
      requestFn: () => classroomio.timetable['duplicate-week'].$post({ json: parsed.data }),
      logContext: 'duplicating a week of the timetable',
      onSuccess: (response) => {
        created = response.data.created;
      },
      onError: () => {
        snackbar.error('snackbar.timetable.duplicate_failed');
      }
    });

    return created;
  }
}

export const timetableApi = new TimetableApi();
