import { describe, expect, it } from 'vitest';

import {
  PREPA_FIRST_YEAR_NIVEAUX,
  PREPA_NIVEAUX,
  getFiliereOfNiveau,
  isFirstYearNiveau,
  isPrepaNiveau
} from '@cio/utils/constants';

// Un niveau est une annee d'un cursus, jamais le cursus. Depuis le 6 septembre
// 2026 la filiere n'est plus une donnee : elle se lit dans le nom du niveau de
// seconde annee, ce qui supprime la table qui devait trancher « MPSI conduit-il
// a PSI ? » — vrai en France, faux au Maroc, et une constante ne peut pas etre
// vraie des deux cotes.

describe('les niveaux, sans table de filieres', () => {
  it('en compte dix-sept, dont huit premieres annees', () => {
    expect(PREPA_NIVEAUX).toHaveLength(17);
    expect(PREPA_FIRST_YEAR_NIVEAUX).toHaveLength(8);
  });

  it('ne donne aucune filiere a une premiere annee', () => {
    // Ce n'est pas un trou a combler : l'eleve n'a pas encore choisi.
    for (const niveau of PREPA_FIRST_YEAR_NIVEAUX) {
      expect(getFiliereOfNiveau(niveau)).toBeNull();
    }
  });

  it('lit la filiere dans le nom de la seconde annee', () => {
    expect(getFiliereOfNiveau('MP')).toBe('MP');
    expect(getFiliereOfNiveau('MPI')).toBe('MPI');
    expect(getFiliereOfNiveau('PC')).toBe('PC');
    expect(getFiliereOfNiveau('PSI')).toBe('PSI');
    expect(getFiliereOfNiveau('PT')).toBe('PT');
    // Le chiffre final distingue l'annee de la filiere.
    expect(getFiliereOfNiveau('TSI2')).toBe('TSI');
    expect(getFiliereOfNiveau('BCPST2')).toBe('BCPST');
    expect(getFiliereOfNiveau('ECG2')).toBe('ECG');
    expect(getFiliereOfNiveau('ECT2')).toBe('ECT');
  });

  it("refuse ce qui n'est pas un niveau", () => {
    for (const value of ['', 'MPSI2', 'Terminale', 'mp', null, undefined]) {
      expect(isPrepaNiveau(value)).toBe(false);
      expect(getFiliereOfNiveau(value)).toBeNull();
    }
  });

  it('distingue les deux annees', () => {
    expect(isFirstYearNiveau('MPSI')).toBe(true);
    expect(isFirstYearNiveau('MP2I')).toBe(true);
    expect(isFirstYearNiveau('MP')).toBe(false);
    expect(isFirstYearNiveau('ECG2')).toBe(false);
  });
});
