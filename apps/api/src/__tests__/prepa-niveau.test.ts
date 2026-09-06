import { describe, expect, it } from 'vitest';

import {
  PREPA_FILIERES,
  PREPA_NIVEAUX,
  getFiliereForNiveau,
  getFilieresForNiveau,
  isFirstYearNiveau,
  isPrepaNiveau
} from '@cio/utils/constants';

// A class carries a niveau; the filière is derived from it — when it can be.
// The one case that must never be "fixed" is PCSI, which belongs to two.
// See prd/scolarite/classes-seances-assiduite.md § Le corollaire.

describe('a niveau is a year of a cursus, not the cursus', () => {
  it('knows the nine filières and the seventeen niveaux', () => {
    expect(PREPA_FILIERES).toEqual(['MP', 'MPI', 'PC', 'PSI', 'PT', 'TSI', 'BCPST', 'ECG', 'ECT']);
    expect(PREPA_NIVEAUX).toHaveLength(17);
  });

  it("rend deux filières pour les niveaux qui n'ont pas encore choisi", () => {
    // PCSI, PTSI et MP2I ouvrent chacun sur deux voies : l'embranchement se
    // joue en seconde année, et rendre une seule valeur inventerait le choix.
    expect(getFilieresForNiveau('PCSI')).toEqual(['PC', 'PSI']);
    expect(getFilieresForNiveau('PTSI')).toEqual(['PT', 'PSI']);
    expect(getFilieresForNiveau('MP2I')).toEqual(['MP', 'MPI']);
  });

  it('traite BCPST comme une voie linéaire', () => {
    // Deux années d'une même voie, sans embranchement : la première année n'y
    // détermine rien, elle continue.
    expect(getFilieresForNiveau('BCPST1')).toEqual(['BCPST']);
    expect(getFilieresForNiveau('BCPST2')).toEqual(['BCPST']);
  });

  it('range les voies commerciales sans indétermination', () => {
    // PCSI rend deux filières parce que la sienne n'est pas encore décidée ;
    // ECG et ECT le sont dès la première année, et rendre deux valeurs ici
    // dirait le contraire.
    expect(getFilieresForNiveau('ECG1')).toEqual(['ECG']);
    expect(getFilieresForNiveau('ECG2')).toEqual(['ECG']);
    expect(getFilieresForNiveau('ECT1')).toEqual(['ECT']);
    expect(getFilieresForNiveau('ECT2')).toEqual(['ECT']);
  });

  it('maps each first-year niveau to its cursus', () => {
    expect(getFilieresForNiveau('MPSI')).toEqual(['MP']);
    expect(getFilieresForNiveau('MP2I')).toEqual(['MP', 'MPI']);
    expect(getFilieresForNiveau('TSI1')).toEqual(['TSI']);
  });

  it('maps a second-year niveau to itself where the names collide', () => {
    expect(getFilieresForNiveau('MP')).toEqual(['MP']);
    expect(getFilieresForNiveau('PSI')).toEqual(['PSI']);
    expect(getFilieresForNiveau('TSI2')).toEqual(['TSI']);
  });

  it('gives every niveau at least one filière', () => {
    for (const niveau of PREPA_NIVEAUX) {
      expect(getFilieresForNiveau(niveau).length).toBeGreaterThan(0);
    }
  });

  it('tells a first year from a second one', () => {
    expect(isFirstYearNiveau('PCSI')).toBe(true);
    expect(isFirstYearNiveau('PC')).toBe(false);
  });
});

describe('PCSI belongs to two filières, and that is not a gap', () => {
  it('returns both, in the order the taxonomy states', () => {
    expect(getFilieresForNiveau('PCSI')).toEqual(['PC', 'PSI']);
  });

  it('refuses to elect one — a single filière is null, never the first of two', () => {
    expect(getFiliereForNiveau('PCSI')).toBeNull();
    expect(getFiliereForNiveau('MPSI')).toBe('MP');
  });
});

describe('an unknown or absent niveau is answered, never thrown', () => {
  it('treats null, undefined and a stray string alike', () => {
    for (const value of [null, undefined, '', 'MPSI-1', 'BCPST']) {
      expect(isPrepaNiveau(value)).toBe(false);
      expect(getFilieresForNiveau(value)).toEqual([]);
      expect(getFiliereForNiveau(value)).toBeNull();
    }
  });

  it('rejects a class name — cohort.name is free text and never a source of niveau', () => {
    expect(isPrepaNiveau('MPSI 1')).toBe(false);
    expect(isPrepaNiveau('TSI 1')).toBe(false);
  });
});
