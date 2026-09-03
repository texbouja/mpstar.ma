import { BaseApiWithErrors, classroomio } from '$lib/utils/services/api';
import type { Bulletin, BulletinRequest } from '../utils/types';

import { snackbar } from '$features/ui/snackbar/store';

const EMPTY_BULLETIN: Bulletin = {
  students: [],
  perAssessment: [],
  perSubject: [],
  general: null,
  termId: null,
  cohortId: null,
  gridId: null
};

/**
 * The three readings of the ledger.
 *
 * Every number here is recomputed server-side on each call: switching grid or
 * term is a read, never a write (invariant 9).
 */
class BulletinApi extends BaseApiWithErrors {
  bulletin = $state<Bulletin>(EMPTY_BULLETIN);

  async load(filters: { termId?: string; cohortId?: string; gridId?: string }) {
    const query = {
      ...(filters.termId ? { termId: filters.termId } : {}),
      ...(filters.cohortId ? { cohortId: filters.cohortId } : {}),
      ...(filters.gridId ? { gridId: filters.gridId } : {})
    };

    return this.execute<BulletinRequest>({
      requestFn: () => classroomio.assessment.bulletin.$get({ query }),
      logContext: 'loading the bulletin reading',
      onSuccess: (response) => {
        this.bulletin = response.data;
      },
      onError: () => {
        snackbar.error('snackbar.assessment.fetch_failed');
      }
    });
  }
}

export const bulletinApi = new BulletinApi();
