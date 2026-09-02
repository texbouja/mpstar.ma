import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ROLE } from '@cio/utils/constants';
import { getCourseMembers, getCourseWithRelations } from '@cio/db/queries/course';
import { getMarksByCourseId } from '@cio/db/queries/mark';
import { getGradebook } from '@api/services/mark/gradebook';
import { getMarks } from '@api/services/mark';

// A mark belongs to the learner, their teacher and the organization's admin —
// never to a classmate. Before this scope existed, any enrolled student could
// read the whole class's gradebook through the course routes.
// See prd/espace-de-cours/plan-execution.md § Les deux défauts découverts.

vi.mock('@cio/db/queries/mark', () => ({
  getMarksByCourseId: vi.fn()
}));

vi.mock('@cio/db/queries/course', () => ({
  getCourseMembers: vi.fn(),
  getCourseWithRelations: vi.fn()
}));

const mockedGetMarksByCourseId = vi.mocked(getMarksByCourseId);
const mockedGetCourseMembers = vi.mocked(getCourseMembers);
const mockedGetCourseWithRelations = vi.mocked(getCourseWithRelations);

const COURSE_ID = 'course-1';
const MOI = 'membre-eleve-1';
const AUTRE = 'membre-eleve-2';

const marque = (groupmemberId: string, exerciseId: string, points: number) =>
  ({
    groupmemberId,
    exerciseId,
    exerciseTitle: `Exercice ${exerciseId}`,
    exercisePoints: 20,
    totalPointsGotten: points
  }) as unknown as Awaited<ReturnType<typeof getMarksByCourseId>>[number];

const membre = (id: string, fullname: string) =>
  ({
    id,
    roleId: ROLE.STUDENT,
    profile: { id: `profil-${id}`, fullname, username: null, avatarUrl: null, email: null }
  }) as unknown as Awaited<ReturnType<typeof getCourseMembers>>[number];

beforeEach(() => {
  vi.clearAllMocks();
  mockedGetMarksByCourseId.mockResolvedValue([
    marque(MOI, 'ex-1', 12),
    marque(AUTRE, 'ex-1', 18),
    marque(AUTRE, 'ex-2', 7)
  ]);
  mockedGetCourseMembers.mockResolvedValue([membre(MOI, 'Moi'), membre(AUTRE, 'Un camarade')]);
  mockedGetCourseWithRelations.mockResolvedValue(null as never);
});

describe('le carnet de notes est borné par la portée du lecteur', () => {
  it('un professeur lit toute la classe', async () => {
    const carnet = await getGradebook(COURSE_ID, { scope: 'all', groupMemberId: null });

    expect(carnet.students).toHaveLength(2);
    expect(Object.keys(carnet.studentMarksByExerciseId).sort()).toEqual([MOI, AUTRE].sort());
  });

  it("un élève ne lit que sa ligne, et aucune de celles d'un camarade", async () => {
    const carnet = await getGradebook(COURSE_ID, { scope: 'own', groupMemberId: MOI });

    expect(carnet.students).toHaveLength(1);
    expect(carnet.students[0].id).toBe(MOI);
    expect(Object.keys(carnet.studentMarksByExerciseId)).toEqual([MOI]);
    expect(carnet.studentMarksByExerciseId[AUTRE]).toBeUndefined();
  });

  it("les colonnes d'exercices restent celles du cours, pour l'élève comme pour le professeur", async () => {
    const professeur = await getGradebook(COURSE_ID, { scope: 'all', groupMemberId: null });
    const eleve = await getGradebook(COURSE_ID, { scope: 'own', groupMemberId: MOI });

    expect(eleve.exercises.map((e) => e.id)).toEqual(professeur.exercises.map((e) => e.id));
  });

  it('une portée nulle est un refus, pas un carnet vide', async () => {
    await expect(getGradebook(COURSE_ID, { scope: 'none', groupMemberId: null })).rejects.toThrow(
      /Not allowed to read this gradebook/
    );
  });
});

describe('la liste brute des notes suit la même portée', () => {
  it('un professeur reçoit toutes les lignes', async () => {
    const notes = await getMarks(COURSE_ID, { scope: 'all', groupMemberId: null });

    expect(notes).toHaveLength(3);
  });

  it('un élève ne reçoit que les siennes', async () => {
    const notes = await getMarks(COURSE_ID, { scope: 'own', groupMemberId: MOI });

    expect(notes).toHaveLength(1);
    expect(notes[0].groupmemberId).toBe(MOI);
  });

  it('une portée nulle est un refus', async () => {
    await expect(getMarks(COURSE_ID, { scope: 'none', groupMemberId: null })).rejects.toThrow(
      /Not allowed to read these marks/
    );
  });
});
