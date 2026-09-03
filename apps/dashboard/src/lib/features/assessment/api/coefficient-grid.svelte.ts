import { BaseApiWithErrors, classroomio } from '$lib/utils/services/api';
import type {
  AssessmentMutationFailure,
  CoefficientGridItem,
  CreateGridRequest,
  DeleteGridRequest,
  DuplicateGridRequest,
  ListGridsRequest,
  SetGridEntriesRequest,
  UpdateGridRequest
} from '../utils/types';
import type { TSetCoefficientGridEntries } from '@cio/utils/validation/assessment';
import { ZCreateCoefficientGrid, ZSetCoefficientGridEntries } from '@cio/utils/validation/assessment';

import { mapZodErrorsToTranslations } from '$lib/utils/validation';
import { snackbar } from '$features/ui/snackbar/store';

/**
 * The coefficient grids. None is authoritative: switching between them on the
 * averages page is a read, and deleting one touches no mark.
 */
class CoefficientGridApi extends BaseApiWithErrors {
  grids = $state<CoefficientGridItem[]>([]);

  async list() {
    return this.execute<ListGridsRequest>({
      requestFn: () => classroomio.assessment.grids.$get(),
      logContext: 'listing the coefficient grids',
      onSuccess: (response) => {
        this.grids = response.data;
      },
      onError: () => {
        snackbar.error('snackbar.grid.fetch_failed');
      }
    });
  }

  async create(name: string): Promise<boolean> {
    const parsed = ZCreateCoefficientGrid.safeParse({ name });
    if (!parsed.success) {
      this.errors = mapZodErrorsToTranslations(parsed.error);
      return false;
    }

    let created = false;

    await this.execute<CreateGridRequest>({
      requestFn: () => classroomio.assessment.grids.$post({ json: parsed.data }),
      logContext: 'creating a coefficient grid',
      onSuccess: () => {
        created = true;
        snackbar.success('snackbar.grid.created');
      },
      onError: (result) => this.reportMutationError(result)
    });

    if (created) await this.list();

    return created;
  }

  async rename(gridId: string, name: string): Promise<boolean> {
    const parsed = ZCreateCoefficientGrid.safeParse({ name });
    if (!parsed.success) {
      this.errors = mapZodErrorsToTranslations(parsed.error);
      return false;
    }

    let renamed = false;

    await this.execute<UpdateGridRequest>({
      requestFn: () => classroomio.assessment.grids[':gridId'].$put({ param: { gridId }, json: parsed.data }),
      logContext: 'renaming a coefficient grid',
      onSuccess: () => {
        renamed = true;
        snackbar.success('snackbar.grid.updated');
      },
      onError: (result) => this.reportMutationError(result)
    });

    if (renamed) await this.list();

    return renamed;
  }

  /** How « CNC — MP » is derived from « CNC — PSI »: a gesture, not a form. */
  async duplicate(gridId: string): Promise<boolean> {
    let duplicated = false;

    await this.execute<DuplicateGridRequest>({
      requestFn: () => classroomio.assessment.grids[':gridId'].duplicate.$post({ param: { gridId } }),
      logContext: 'duplicating a coefficient grid',
      onSuccess: () => {
        duplicated = true;
        snackbar.success('snackbar.grid.duplicated');
      },
      onError: (result) => this.reportMutationError(result)
    });

    if (duplicated) await this.list();

    return duplicated;
  }

  /** Saves the whole set of weights: a subject dropped from the list leaves the grid. */
  async saveEntries(gridId: string, entries: TSetCoefficientGridEntries['entries']): Promise<boolean> {
    const parsed = ZSetCoefficientGridEntries.safeParse({ entries });
    if (!parsed.success) {
      this.errors = mapZodErrorsToTranslations(parsed.error);
      return false;
    }

    let saved = false;

    await this.execute<SetGridEntriesRequest>({
      requestFn: () => classroomio.assessment.grids[':gridId'].entries.$put({ param: { gridId }, json: parsed.data }),
      logContext: 'saving the coefficient grid',
      onSuccess: () => {
        saved = true;
        snackbar.success('snackbar.grid.saved');
      },
      onError: (result) => this.reportMutationError(result)
    });

    if (saved) await this.list();

    return saved;
  }

  async remove(gridId: string): Promise<boolean> {
    let removed = false;

    await this.execute<DeleteGridRequest>({
      requestFn: () => classroomio.assessment.grids[':gridId'].$delete({ param: { gridId } }),
      logContext: 'deleting a coefficient grid',
      onSuccess: () => {
        removed = true;
        snackbar.success('snackbar.grid.deleted');
      },
      onError: (result) => this.reportMutationError(result)
    });

    if (removed) await this.list();

    return removed;
  }

  private reportMutationError(result: AssessmentMutationFailure | string) {
    if (typeof result === 'string') {
      snackbar.error(result);
      return;
    }

    if (result.field && result.error) {
      this.errors[result.field] = result.error;
      return;
    }

    snackbar.error('snackbar.grid.save_failed');
  }
}

export const coefficientGridApi = new CoefficientGridApi();
