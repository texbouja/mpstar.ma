import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getExerciseById, getExerciseExtension } from '@cio/db/queries/exercise';
import { resolveHomeworkDeadline } from '@cio/core/services/exercise/homework';

// The closure is checked in the service, never only on screen: a deadline that
// exists in the interface alone is not a deadline. And it never punishes — it
// stays off unless the teacher asks for it.
// See prd/espace-de-cours/README.md § Décision 2.

vi.mock('@cio/db/queries/exercise', () => ({
  createExercises: vi.fn(),
  createQuestions: vi.fn(),
  getExerciseById: vi.fn(),
  getExerciseExtension: vi.fn()
}));

vi.mock('@cio/core/services/course/slug', () => ({
  resolveItemSlug: vi.fn()
}));

const mockedGetExerciseById = vi.mocked(getExerciseById);
const mockedGetExerciseExtension = vi.mocked(getExerciseExtension);

const HIER = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
const DEMAIN = new Date(Date.now() + 24 * 3600 * 1000).toISOString();

const exercice = (fields: { dueBy: string | null; enforceDueBy: boolean }) =>
  fields as unknown as Awaited<ReturnType<typeof getExerciseById>>;

beforeEach(() => {
  vi.clearAllMocks();
  mockedGetExerciseExtension.mockResolvedValue(null);
});

describe("l'échéance ferme, mais ne punit pas", () => {
  it('sans fermeture demandée, une remise en retard passe', async () => {
    mockedGetExerciseById.mockResolvedValue(exercice({ dueBy: HIER, enforceDueBy: false }));

    const { closed } = await resolveHomeworkDeadline('ex-1', 'profil-1');

    expect(closed).toBe(false);
  });

  it('fermeture demandée et échéance dépassée : la remise est refusée', async () => {
    mockedGetExerciseById.mockResolvedValue(exercice({ dueBy: HIER, enforceDueBy: true }));

    const { closed } = await resolveHomeworkDeadline('ex-1', 'profil-1');

    expect(closed).toBe(true);
  });

  it('une prolongation qui couvre le dépôt rouvre pour ce seul élève', async () => {
    mockedGetExerciseById.mockResolvedValue(exercice({ dueBy: HIER, enforceDueBy: true }));
    mockedGetExerciseExtension.mockResolvedValue({ extendedUntil: DEMAIN });

    const { closed, effectiveDueBy } = await resolveHomeworkDeadline('ex-1', 'profil-1');

    expect(closed).toBe(false);
    expect(effectiveDueBy).toBe(DEMAIN);
  });

  it('une prolongation expirée ne rouvre rien', async () => {
    mockedGetExerciseById.mockResolvedValue(exercice({ dueBy: HIER, enforceDueBy: true }));
    mockedGetExerciseExtension.mockResolvedValue({ extendedUntil: HIER });

    const { closed } = await resolveHomeworkDeadline('ex-1', 'profil-1');

    expect(closed).toBe(true);
  });

  it('un exercice sans échéance ne ferme jamais, même fermeture activée', async () => {
    mockedGetExerciseById.mockResolvedValue(exercice({ dueBy: null, enforceDueBy: true }));

    const { closed } = await resolveHomeworkDeadline('ex-1', 'profil-1');

    expect(closed).toBe(false);
  });

  it("la prolongation n'est lue que lorsque la fermeture est active", async () => {
    mockedGetExerciseById.mockResolvedValue(exercice({ dueBy: HIER, enforceDueBy: false }));

    await resolveHomeworkDeadline('ex-1', 'profil-1');

    expect(mockedGetExerciseExtension).not.toHaveBeenCalled();
  });
});
