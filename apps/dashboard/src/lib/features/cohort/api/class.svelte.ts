import { BaseApiWithErrors, classroomio } from '$lib/utils/services/api';
import type {
  AddClassStudentsRequest,
  AssignClassTeacherRequest,
  ClassDetail,
  ClassItem,
  ClassTeacher,
  GetClassRequest,
  ListClassTeachersRequest,
  ListClassesRequest,
  ListTeachingTeamRequest,
  RemoveClassStudentRequest,
  RemoveClassTeacherRequest,
  TeachingProfile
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
  /** Who teaches the opened class, and for which subject. */
  teachers = $state<ClassTeacher[]>([]);
  /** The people the assignment picker offers — the org's ADMIN and TUTOR members. */
  teachingTeam = $state<TeachingProfile[]>([]);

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
    await this.execute<GetClassRequest>({
      requestFn: () => classroomio.cohort.classes[':cohortId'].$get({ param: { cohortId } }),
      logContext: 'opening a class',
      onSuccess: (response) => {
        this.opened = response.data;
      },
      onError: () => {
        snackbar.error('snackbar.class.fetch_failed');
      }
    });

    // Staffing is part of reading a class: opening one without it would show a
    // class nobody teaches, which is a different fact.
    await this.listTeachers(cohortId);
  }

  async listTeachers(cohortId: string) {
    return this.execute<ListClassTeachersRequest>({
      requestFn: () => classroomio.cohort.classes[':cohortId'].teachers.$get({ param: { cohortId } }),
      logContext: 'listing the teachers of a class',
      onSuccess: (response) => {
        this.teachers = response.data;
      },
      onError: () => {
        snackbar.error('snackbar.class.fetch_failed');
      }
    });
  }

  async loadTeachingTeam() {
    return this.execute<ListTeachingTeamRequest>({
      requestFn: () => classroomio.cohort.classes['teaching-team'].$get(),
      logContext: 'listing the teaching team',
      onSuccess: (response) => {
        this.teachingTeam = response.data;
      },
      onError: () => {
        snackbar.error('snackbar.class.fetch_failed');
      }
    });
  }

  async assignTeacher(cohortId: string, subjectId: string, profileId: string): Promise<boolean> {
    let assigned = false;

    await this.execute<AssignClassTeacherRequest>({
      requestFn: () =>
        classroomio.cohort.classes[':cohortId'].teachers.$post({ param: { cohortId }, json: { subjectId, profileId } }),
      logContext: 'assigning a teacher to a class',
      onSuccess: (response) => {
        assigned = true;
        this.teachers = response.data;
        snackbar.success('snackbar.class.teacher_assigned');
      },
      onError: () => {
        snackbar.error('snackbar.class.save_failed');
      }
    });

    return assigned;
  }

  async removeTeacher(cohortId: string, assignmentId: string): Promise<boolean> {
    let removed = false;

    await this.execute<RemoveClassTeacherRequest>({
      requestFn: () =>
        classroomio.cohort.classes[':cohortId'].teachers[':assignmentId'].$delete({
          param: { cohortId, assignmentId }
        }),
      logContext: 'removing a teacher from a class',
      onSuccess: (response) => {
        removed = true;
        this.teachers = response.data;
        snackbar.success('snackbar.class.teacher_removed');
      },
      onError: () => {
        snackbar.error('snackbar.class.save_failed');
      }
    });

    return removed;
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
