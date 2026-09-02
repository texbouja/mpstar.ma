import { describe, expect, it } from 'vitest';

import {
  COURSE_GATE,
  type CourseDataScope,
  type CourseRelation,
  ROLE,
  courseDataScope,
  courseGateAllows,
  isCeilingRefusal
} from '@cio/utils/constants';

/**
 * The access matrix of `prd/espace-de-cours/plan-execution.md` § Le modèle,
 * transcribed as data. Changing a right is a line to edit here; changing one by
 * accident fails a named cell.
 *
 * Subject = (organization role, relation to this course). Nothing in this file
 * touches a database: the matrix is a pure function of that pair.
 */
type Sujet = {
  nom: string;
  relation: CourseRelation;
  lire: boolean;
  ecrire: boolean;
  administrer: boolean;
  portee: CourseDataScope;
};

const MATRICE: Sujet[] = [
  {
    nom: 'team — le professeur du cours',
    relation: { isTeamMember: true, isOrgAdmin: false, isCourseMember: true, orgRoleId: ROLE.TUTOR },
    lire: true,
    ecrire: true,
    administrer: true,
    portee: 'all'
  },
  {
    nom: "orgAdmin — l'administrateur, non membre de l'équipe",
    relation: { isTeamMember: false, isOrgAdmin: true, isCourseMember: false, orgRoleId: ROLE.ADMIN },
    lire: true,
    ecrire: false,
    administrer: true,
    portee: 'all'
  },
  {
    nom: "student — l'élève inscrit",
    relation: { isTeamMember: false, isOrgAdmin: false, isCourseMember: true, orgRoleId: ROLE.STUDENT },
    lire: true,
    ecrire: false,
    administrer: false,
    portee: 'own'
  },
  {
    nom: 'staff — la scolarité',
    relation: { isTeamMember: false, isOrgAdmin: false, isCourseMember: false, orgRoleId: ROLE.STAFF },
    lire: false,
    ecrire: false,
    administrer: false,
    portee: 'none'
  },
  {
    nom: 'stranger — aucune relation',
    relation: { isTeamMember: false, isOrgAdmin: false, isCourseMember: false, orgRoleId: null },
    lire: false,
    ecrire: false,
    administrer: false,
    portee: 'none'
  }
];

describe('la matrice d’accès aux cours', () => {
  for (const sujet of MATRICE) {
    describe(sujet.nom, () => {
      it(`lit le cours : ${sujet.lire}`, () => {
        expect(courseGateAllows(COURSE_GATE.READ, sujet.relation)).toBe(sujet.lire);
      });

      it(`écrit le contenu : ${sujet.ecrire}`, () => {
        expect(courseGateAllows(COURSE_GATE.WRITE, sujet.relation)).toBe(sujet.ecrire);
      });

      it(`compose l’équipe : ${sujet.administrer}`, () => {
        expect(courseGateAllows(COURSE_GATE.ADMINISTER, sujet.relation)).toBe(sujet.administrer);
      });

      it(`porte des données par élève : ${sujet.portee}`, () => {
        expect(courseDataScope(sujet.relation)).toBe(sujet.portee);
      });
    });
  }
});

describe('les propriétés que la conjonction garantit', () => {
  it("un STAFF ajouté par erreur à l'équipe d'un cours n'écrit toujours rien", () => {
    const staffDansLEquipe: CourseRelation = {
      isTeamMember: true,
      isOrgAdmin: false,
      isCourseMember: true,
      orgRoleId: ROLE.STAFF
    };

    expect(courseGateAllows(COURSE_GATE.WRITE, staffDansLEquipe)).toBe(false);
    expect(isCeilingRefusal(staffDansLEquipe)).toBe(true);
  });

  it("un ADMIN d'organisation qui se donne une ligne d'équipe écrit — c'est un geste tracé", () => {
    const adminDevenuAuteur: CourseRelation = {
      isTeamMember: true,
      isOrgAdmin: true,
      isCourseMember: true,
      orgRoleId: ROLE.ADMIN
    };

    expect(courseGateAllows(COURSE_GATE.WRITE, adminDevenuAuteur)).toBe(true);
  });

  it("la lecture d'un ADMIN non membre ne régresse pas : contenu et données par élève", () => {
    const adminNonMembre = MATRICE[1].relation;

    expect(courseGateAllows(COURSE_GATE.READ, adminNonMembre)).toBe(true);
    expect(courseDataScope(adminNonMembre)).toBe('all');
  });

  it("un élève ne lit que ses propres lignes, jamais celles d'un camarade", () => {
    expect(courseDataScope(MATRICE[2].relation)).toBe('own');
  });

  it('un rôle inconnu n’ouvre aucune porte', () => {
    const roleInconnu: CourseRelation = {
      isTeamMember: true,
      isOrgAdmin: false,
      isCourseMember: true,
      orgRoleId: 99
    };

    expect(courseGateAllows(COURSE_GATE.WRITE, roleInconnu)).toBe(false);
  });
});
