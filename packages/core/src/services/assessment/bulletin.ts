import { harmonizeMarks, rankMarks, weightedAverage } from './harmonization';

/**
 * The three readings of the ledger — per paper, per subject, and general.
 *
 * All three are **bounded by a term** (invariant 12): a subject average, a rank
 * and a general ranking cover a period, never "everything so far". And none of
 * them is stored (invariant 9): every number here is recomputed from the raw
 * marks on each read, which is what makes a réclamation move the whole class.
 *
 * Pure functions over data the caller fetched — no database access, so the
 * arithmetic can be tested without a fixture.
 *
 * See prd/scolarite/classes-seances-assiduite.md § 4.4.
 */

export interface BulletinAssessment {
  id: string;
  title: string;
  heldOn: string;
  coefficient: number;
  pointsTotal: number;
  harmonizedMin: number | null;
  harmonizedMax: number | null;
  subjectId: string | null;
  subjectName: string | null;
  cohortIds: string[];
}

export interface BulletinResult {
  assessmentId: string;
  profileId: string;
  value: number | null;
}

export interface BulletinStudent {
  profileId: string;
  studentName: string;
}

/** One student's line on one paper: what the marker wrote, what it becomes on 20, and where it ranks. */
export interface AssessmentRow {
  profileId: string;
  raw: number | null;
  harmonized: number | null;
  rank: number | null;
}

/** A paper, with every student's three columns. Never two: raw alone is not comparable, harmonised alone hides the correction. */
export interface AssessmentReading {
  assessmentId: string;
  title: string;
  heldOn: string;
  coefficient: number;
  pointsTotal: number;
  isHarmonized: boolean;
  subjectId: string | null;
  subjectName: string | null;
  rows: AssessmentRow[];
}

export interface SubjectRow {
  profileId: string;
  average: number | null;
  rank: number | null;
}

/** The bulletin's own reading: one line per subject, and nothing that adds them up. */
export interface SubjectReading {
  subjectId: string | null;
  subjectName: string | null;
  classAverage: number | null;
  rows: SubjectRow[];
}

/** The conseil de classe reading, only ever produced when a grid was chosen. */
export interface GeneralReading {
  gridId: string;
  gridName: string;
  classAverage: number | null;
  rows: SubjectRow[];
}

export interface BulletinInput {
  students: BulletinStudent[];
  assessments: BulletinAssessment[];
  results: BulletinResult[];
  /** Absent subject weights mean "excluded from this grid", never "weighted zero". */
  grid: { id: string; name: string; entries: { subjectId: string; coefficient: number }[] } | null;
}

export interface BulletinReading {
  students: BulletinStudent[];
  perAssessment: AssessmentReading[];
  perSubject: SubjectReading[];
  general: GeneralReading | null;
}

/** Papers held within a term's inclusive bounds. Dates are `YYYY-MM-DD`, so string order is chronological order. */
export function assessmentsInTerm<T extends { heldOn: string }>(
  assessments: readonly T[],
  term: { startsOn: string; endsOn: string } | null
): T[] {
  if (!term) return [...assessments];

  return assessments.filter((item) => term.startsOn <= item.heldOn && item.heldOn <= term.endsOn);
}

/** Papers a class sat. A paper targeting no class at all stays visible — it is unattached, not hidden. */
export function assessmentsForCohort<T extends { cohortIds: string[] }>(
  assessments: readonly T[],
  cohortId: string | null
): T[] {
  if (!cohortId) return [...assessments];

  return assessments.filter((item) => item.cohortIds.length === 0 || item.cohortIds.includes(cohortId));
}

/**
 * The per-paper reading: three columns for every student, always together.
 *
 * The extremes are drawn from the marks of the students in view, so a class
 * filter on a DS commun changes who is displayed but **not** the harmonisation:
 * the targets belong to the paper, and a paper is harmonised once, over all the
 * classes that sat it.
 */
export function readPerAssessment(input: BulletinInput): AssessmentReading[] {
  const resultsByAssessment = new Map<string, Map<string, number | null>>();

  for (const result of input.results) {
    const byProfile = resultsByAssessment.get(result.assessmentId) ?? new Map<string, number | null>();
    byProfile.set(result.profileId, result.value);
    resultsByAssessment.set(result.assessmentId, byProfile);
  }

  return input.assessments.map((assessment) => {
    const byProfile = resultsByAssessment.get(assessment.id) ?? new Map<string, number | null>();
    const rawValues = input.students.map((student) => byProfile.get(student.profileId) ?? null);
    const harmonized = harmonizeMarks(rawValues, assessment);
    const ranks = rankMarks(harmonized);

    const rows = input.students.map((student, index) => ({
      profileId: student.profileId,
      raw: rawValues[index] ?? null,
      harmonized: harmonized[index] ?? null,
      rank: ranks[index] ?? null
    }));

    return {
      assessmentId: assessment.id,
      title: assessment.title,
      heldOn: assessment.heldOn,
      coefficient: assessment.coefficient,
      pointsTotal: assessment.pointsTotal,
      isHarmonized: assessment.harmonizedMin !== null && assessment.harmonizedMax !== null,
      subjectId: assessment.subjectId,
      subjectName: assessment.subjectName,
      rows
    };
  });
}

/**
 * The per-subject reading — the bulletin's own.
 *
 * Every average is taken over **harmonised** marks (invariant 11) and weighted
 * by the paper's coefficient alone: no subject weight enters here (invariant 8).
 * A grid only ever intervenes in the general reading.
 *
 * Papers with no subject are grouped under a null one rather than dropped: an
 * unattached paper must stay readable everywhere.
 */
export function readPerSubject(perAssessment: AssessmentReading[], students: BulletinStudent[]): SubjectReading[] {
  const bySubject = new Map<string, AssessmentReading[]>();

  for (const reading of perAssessment) {
    const key = reading.subjectId ?? '';
    const existing = bySubject.get(key) ?? [];
    existing.push(reading);
    bySubject.set(key, existing);
  }

  const readings: SubjectReading[] = [];

  for (const [key, subjectAssessments] of bySubject) {
    const averages = students.map((student) => {
      const entries = subjectAssessments.map((reading) => ({
        value: reading.rows.find((row) => row.profileId === student.profileId)?.harmonized ?? null,
        coefficient: reading.coefficient
      }));

      return weightedAverage(entries);
    });

    const ranks = rankMarks(averages);
    const reported = averages.filter((value): value is number => value !== null);
    const classAverage = reported.length > 0 ? reported.reduce((sum, value) => sum + value, 0) / reported.length : null;

    readings.push({
      subjectId: key === '' ? null : key,
      subjectName: subjectAssessments[0]?.subjectName ?? null,
      classAverage,
      rows: students.map((student, index) => ({
        profileId: student.profileId,
        average: averages[index] ?? null,
        rank: ranks[index] ?? null
      }))
    });
  }

  // Named subjects first, alphabetically; the unattached bucket last, where it
  // reads as a leftover to fix rather than as a subject of its own.
  return readings.sort((first, second) => {
    if (first.subjectId === null) return 1;
    if (second.subjectId === null) return -1;

    return (first.subjectName ?? '').localeCompare(second.subjectName ?? '');
  });
}

/**
 * The general reading — the conseil de classe one, produced only when a grid was
 * chosen.
 *
 * **A subject absent from the grid is excluded, not weighted zero.** The two are
 * different: excluding leaves the average of the remaining subjects alone,
 * weighting zero would drag it down. The unattached bucket is excluded too — it
 * has no subject, so no grid can weigh it.
 */
export function readGeneral(
  perSubject: SubjectReading[],
  students: BulletinStudent[],
  grid: BulletinInput['grid']
): GeneralReading | null {
  if (!grid) return null;

  const coefficientBySubject = new Map(grid.entries.map((entry) => [entry.subjectId, entry.coefficient]));

  const averages = students.map((student) => {
    const entries = perSubject
      .filter((reading) => reading.subjectId !== null && coefficientBySubject.has(reading.subjectId))
      .map((reading) => ({
        value: reading.rows.find((row) => row.profileId === student.profileId)?.average ?? null,
        coefficient: coefficientBySubject.get(reading.subjectId!) ?? 0
      }));

    return weightedAverage(entries);
  });

  const ranks = rankMarks(averages);
  const reported = averages.filter((value): value is number => value !== null);
  const classAverage = reported.length > 0 ? reported.reduce((sum, value) => sum + value, 0) / reported.length : null;

  return {
    gridId: grid.id,
    gridName: grid.name,
    classAverage,
    rows: students.map((student, index) => ({
      profileId: student.profileId,
      average: averages[index] ?? null,
      rank: ranks[index] ?? null
    }))
  };
}

/** The three readings at once, from one fetch. */
export function readBulletin(input: BulletinInput): BulletinReading {
  const perAssessment = readPerAssessment(input);
  const perSubject = readPerSubject(perAssessment, input.students);
  const general = readGeneral(perSubject, input.students, input.grid);

  return { students: input.students, perAssessment, perSubject, general };
}
