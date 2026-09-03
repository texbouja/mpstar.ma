import { BaseApiWithErrors, classroomio } from '$lib/utils/services/api';
import type {
  AddClassStudentsRequest,
  ClassDetail,
  ClassItem,
  GetClassRequest,
  ListClassesRequest,
  RemoveClassStudentRequest
} from '../utils/types';

import { snackbar } from '$features/ui/snackbar/store';

/**
 * The classes of the organization — the cohorts bearing a niveau, and nothing
 * else. The scolarité opens one, reads it, and composes its list of students;
 * the courses, the newsfeed and the goals of a class stay on the cohort screens,
 * with the teaching team.
 */
class ClassApi extends BaseApiWithErrors {
  classes = $state<ClassItem[]>([]);
  /** The class being read, or `null` when the list is at rest. */
  opened = $state<ClassDetail | null>(null);

  async list() {
    return this.execute<ListClassesRequest>({
      requestFn: () => classroomio.cohort.classes.$get(),
      logContext: 'listing the classes',
      onSuccess: (response) => {
        this.classes = response.data;
      },
      onError: () => {
        snackbar.error('snackbar.class.fetch_failed');
      }
    });
  }

  async open(cohortId: string) {
    return this.execute<GetClassRequest>({
      requestFn: () => classroomio.cohort.classes[':cohortId'].$get({ param: { cohortId } }),
      logContext: 'opening a class',
      onSuccess: (response) => {
        this.opened = response.data;
      },
      onError: () => {
        snackbar.error('snackbar.class.fetch_failed');
      }
    });
  }

  async addStudents(cohortId: string, profileIds: string[]): Promise<boolean> {
    if (profileIds.length === 0) return false;

    let seated = false;

    await this.execute<AddClassStudentsRequest>({
      requestFn: () =>
        classroomio.cohort.classes[':cohortId'].students.$post({ param: { cohortId }, json: { profileIds } }),
      logContext: 'seating students in a class',
      onSuccess: (response) => {
        seated = true;
        this.opened = response.data;
        snackbar.success('snackbar.class.students_added');
      },
      onError: () => {
        snackbar.error('snackbar.class.save_failed');
      }
    });

    if (seated) await this.list();

    return seated;
  }

  async removeStudent(cohortId: string, profileId: string): Promise<boolean> {
    let removed = false;

    await this.execute<RemoveClassStudentRequest>({
      requestFn: () =>
        classroomio.cohort.classes[':cohortId'].students[':profileId'].$delete({ param: { cohortId, profileId } }),
      logContext: 'removing a student from a class',
      onSuccess: (response) => {
        removed = true;
        this.opened = response.data;
        snackbar.success('snackbar.class.student_removed');
      },
      onError: () => {
        snackbar.error('snackbar.class.save_failed');
      }
    });

    if (removed) await this.list();

    return removed;
  }
}

export const classApi = new ClassApi();
