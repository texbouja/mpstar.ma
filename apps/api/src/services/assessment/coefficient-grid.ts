import type {
  TCreateCoefficientGrid,
  TSetCoefficientGridEntries,
  TUpdateCoefficientGrid
} from '@cio/utils/validation/assessment';
import {
  createCoefficientGrid,
  deleteCoefficientGrid,
  getCoefficientGridById,
  listCoefficientGridEntries,
  listCoefficientGrids,
  listSubjects,
  setCoefficientGridEntries,
  updateCoefficientGrid
} from '@cio/db/queries/assessment';
import type { TCoefficientGrid } from '@cio/db/types';

import { AppError, ErrorCodes } from '@api/utils/errors';

/**
 * The coefficient grids of an organization — the weights a general average is
 * read through at a conseil de classe.
 *
 * None of them is the truth. A centre holds several at once, one per concours
 * plus its own, and nothing here elects one: there is no default grid, and the
 * averages page opens with none selected.
 */

/** A grid with its weights, which is the only shape a screen ever wants. */
export interface CoefficientGridWithEntries extends TCoefficientGrid {
  entries: { subjectId: string; coefficient: number }[];
}

/** A grid of another organization is a 404, never a 403. */
async function requireGridInOrg(gridId: string, organizationId: string): Promise<TCoefficientGrid> {
  const found = await getCoefficientGridById(gridId);
  if (!found || found.organizationId !== organizationId) {
    throw new AppError('Coefficient grid not found', ErrorCodes.COEFFICIENT_GRID_NOT_FOUND, 404);
  }

  return found;
}

async function assertNameFree(organizationId: string, name: string, excludeGridId?: string): Promise<void> {
  const grids = await listCoefficientGrids(organizationId);
  const taken = grids.some((grid) => grid.id !== excludeGridId && grid.name === name);

  if (taken) {
    throw new AppError('A grid with this name already exists', ErrorCodes.COEFFICIENT_GRID_NAME_TAKEN, 409, 'name');
  }
}

export async function listCoefficientGridsService(organizationId: string): Promise<CoefficientGridWithEntries[]> {
  const grids = await listCoefficientGrids(organizationId);
  const entries = await listCoefficientGridEntries(grids.map((grid) => grid.id));
  const entriesByGrid = new Map<string, { subjectId: string; coefficient: number }[]>();

  for (const entry of entries) {
    const existing = entriesByGrid.get(entry.gridId) ?? [];
    existing.push({ subjectId: entry.subjectId, coefficient: entry.coefficient });
    entriesByGrid.set(entry.gridId, existing);
  }

  return grids.map((grid) => ({ ...grid, entries: entriesByGrid.get(grid.id) ?? [] }));
}

export async function createCoefficientGridService(
  organizationId: string,
  data: TCreateCoefficientGrid
): Promise<TCoefficientGrid> {
  const name = data.name.trim();
  await assertNameFree(organizationId, name);

  const existingGrids = await listCoefficientGrids(organizationId);
  const nextPosition = existingGrids.length;
  const created = await createCoefficientGrid({ organizationId, name, position: nextPosition });

  if (!created) {
    throw new AppError('Failed to create the grid', ErrorCodes.COEFFICIENT_GRID_CREATE_FAILED, 500);
  }

  return created;
}

export async function updateCoefficientGridService(
  gridId: string,
  organizationId: string,
  data: TUpdateCoefficientGrid
): Promise<TCoefficientGrid> {
  await requireGridInOrg(gridId, organizationId);

  const name = data.name.trim();
  await assertNameFree(organizationId, name, gridId);

  const updated = await updateCoefficientGrid(gridId, { name });
  if (!updated) {
    throw new AppError('Failed to update the grid', ErrorCodes.COEFFICIENT_GRID_UPDATE_FAILED, 500);
  }

  return updated;
}

/**
 * Copies a grid and its weights under a new name.
 *
 * This is how « CNC — MP » is obtained from « CNC — PSI »: a conseil de classe
 * derives a variant, it does not retype twenty coefficients.
 */
export async function duplicateCoefficientGridService(
  gridId: string,
  organizationId: string
): Promise<TCoefficientGrid> {
  const source = await requireGridInOrg(gridId, organizationId);
  const grids = await listCoefficientGrids(organizationId);
  const existingNames = new Set(grids.map((grid) => grid.name));

  // " (2)", then " (3)"… rather than refusing: a duplicate is a gesture, not a
  // form, and stopping it on a name clash would send the user back to rename.
  let copyIndex = 2;
  let copyName = `${source.name} (${copyIndex})`;
  while (existingNames.has(copyName)) {
    copyIndex += 1;
    copyName = `${source.name} (${copyIndex})`;
  }

  const created = await createCoefficientGrid({
    organizationId,
    name: copyName,
    position: grids.length
  });

  if (!created) {
    throw new AppError('Failed to duplicate the grid', ErrorCodes.COEFFICIENT_GRID_CREATE_FAILED, 500);
  }

  const sourceEntries = await listCoefficientGridEntries([source.id]);
  await setCoefficientGridEntries(
    created.id,
    sourceEntries.map((entry) => ({ subjectId: entry.subjectId, coefficient: entry.coefficient }))
  );

  return created;
}

export async function deleteCoefficientGridService(gridId: string, organizationId: string): Promise<TCoefficientGrid> {
  await requireGridInOrg(gridId, organizationId);

  const deleted = await deleteCoefficientGrid(gridId);
  if (!deleted) {
    throw new AppError('Failed to delete the grid', ErrorCodes.COEFFICIENT_GRID_DELETE_FAILED, 500);
  }

  return deleted;
}

/**
 * Replaces a grid's weights.
 *
 * A subject not listed loses its entry, and is thereby excluded from this
 * grid's computation — which is different from being weighted zero, and is what
 * lets a concours scale ignore what it does not mark.
 */
export async function setCoefficientGridEntriesService(
  gridId: string,
  organizationId: string,
  data: TSetCoefficientGridEntries
): Promise<CoefficientGridWithEntries> {
  const grid = await requireGridInOrg(gridId, organizationId);

  const subjects = await listSubjects(organizationId);
  const ownedIds = new Set(subjects.map((subject) => subject.id));
  const foreign = data.entries.filter((entry) => !ownedIds.has(entry.subjectId));

  if (foreign.length > 0) {
    throw new AppError(
      'One of the subjects does not belong to this organization',
      ErrorCodes.SUBJECT_NOT_FOUND,
      404,
      'entries'
    );
  }

  await setCoefficientGridEntries(gridId, data.entries);

  return { ...grid, entries: data.entries };
}
