# Scolarité — rôle STAFF et registre de notation

## Status

- Plan d'exécution. **Lots 1 à 3 livrés et déployés** ; la suite est dans `classes-seances-assiduite.md`.
- Rédigé pour être exécuté par un agent, lot par lot, avec un point d'arrêt entre chaque lot.
- **Révision du 2 septembre 2026 au soir** : la chaîne numérisation / code-barres / anonymat est **abandonnée** — le service la tient déjà hors de la plateforme — et le schéma 2 se réduit à une **saisie manuelle par le STAFF**. Cela révise l'invariant 4, livré au lot 1. Voir § Le schéma 2.
- **Révision du 4 septembre 2026** : **la saisie des notes appartient au service de scolarité dans les deux schémas** ; le professeur passe en **lecture seule sur ses classes** et demande une rectification au lieu de corriger lui-même. Cela révise l'invariant 4 une seconde fois et retire `ASSESSMENT_RESULT_TRANSCRIBE` avant même sa livraison. La chaîne d'anonymat est **partiellement rouverte** : la plateforme peut tenir la table d'appariement, le matériel reste dehors. Voir § Le schéma 2, et `classes-seances-assiduite.md` § La sixième décision de fond.
- Spécification fonctionnelle de référence : artefact « Scolarité MPStar ». Ce document n'en est que la traduction technique ; en cas de contradiction, la spécification fait foi et l'écart doit être signalé, pas tranché seul.

## Le cadrage : pourquoi la scolarité prime sur le numérique

À lire avant tout le reste, y compris avant `classes-seances-assiduite.md`. Les plans répètent que le numérique est *facultatif* et *sans autorité* ; voici d'où cela vient. Sans ce motif, la règle passe pour une frilosité qu'une bonne idée suffirait à lever.

**Une prépa est un système séculaire qui a fait ses preuves.** Il repose sur le travail de proximité et le suivi personnalisé. Un professeur de maths ou de physique n'assure souvent qu'**une seule classe** : il connaît ses trente élèves un par un. Il n'est pas seulement celui qui dispense un contenu magistral — c'est un **préparateur de concours**, au même titre qu'un entraîneur sportif. Ce n'est pas la plateforme qui produit la valeur, c'est cette relation. La plateforme la sert ou lui nuit ; elle ne la remplace pas.

**Un élève de prépa a jusqu'à 36 heures de cours par semaine.** Le numérique ne doit pas devenir un fardeau de plus. Le LMS est une **assistance pour ceux qui ont besoin d'encadrement sur leur temps libre**, jamais une obligation. Toute mécanique qui rendrait une activité numérique obligatoire — une leçon à ouvrir, une échéance qui sanctionne, une présence en ligne qui compte — travaille contre l'élève et contre le produit.

**Et la raison qu'on ne met pas dans une plaquette :** les professeurs ont leurs habitudes et leur zone de confort. Leur imposer une méthode qui **ajoute de la charge de travail** mène droit dans le mur, quelle que soit la qualité de l'outil. C'est la plus opérante des deux raisons, parce qu'elle se vérifie fonctionnalité par fonctionnalité.

**La règle de conception qui en découle**, à appliquer à toute surface destinée à un professeur : *est-ce que cela ajoute des minutes à sa semaine ?* Si oui, la fonctionnalité est à refaire, pas à documenter. C'est ce qui explique, rétrospectivement, des choix déjà pris qui semblaient de simples préférences :

- le TUTOR **reporte** une note, il ne corrige pas dans la plateforme ;
- l'appel se tient sur un téléphone, tout le monde présent par défaut, on ne marque que les exceptions ;
- l'harmonisation se règle en **trois champs**, pas dans un éditeur de barème ;
- le détail de la notation question par question **n'entre pas** dans le produit ;
- la livraison des sujets se fait **par intention du professeur**, jamais par un automate à l'heure dite.

Aucun de ces choix n'est une limitation à lever plus tard. Ce sont des applications de la même règle.

## Ce que ce plan couvre

Trois lots, dans cet ordre, chacun livrable et testable seul :

| Lot | Contenu | Dépend de |
| --- | --- | --- |
| 1 | Le rôle STAFF et le harnais de capacités | rien |
| 2 | Le registre de notation (`assessment`, `assessment_result`) | lot 1 |
| 3 | Schéma 1 — report des notes par le TUTOR, agrégation par le STAFF | lot 2 |

## Ce que ce plan ne couvre pas, et pourquoi

Ne pas commencer ces chantiers, ne pas préparer de tables pour eux, ne pas « prévoir le coup » dans les migrations de ce plan.

- **La chaîne numérisation / code-barres / anonymat — abandonnée, pas reportée.** Tranché le 2 septembre 2026 au soir. Ce serait charger la plateforme d'une tâche qui n'est pas la sienne : le service de scolarité dispose déjà d'un **mécanisme portable d'impression et de lecture de codes-barres, relié à Excel par un greffon**, et il fonctionne. L'anonymat est produit et levé **à l'extérieur**. Ne pas construire d'appariement, pas de numérisation, pas d'annotation PDF — et ne pas laisser cette voie ouverte dans une table « au cas où ». Voir la décision sur le schéma 2 ci-dessous.
- **L'import XLSX** — souhaitable globalement, à programmer plus tard, à côté de l'import CSV. **Attention à la prémisse** : le dépôt n'a aujourd'hui **aucun import**, ni CSV ni autre. Ce qui existe est un *export* CSV du carnet de notes des exercices (`generateMarksCSV`, `apps/dashboard/src/lib/features/course/utils/marks-utils.ts`), donc côté numérique et sans autorité. Un import de notes du registre est un chantier neuf, et il devra dire ce qu'il fait d'une ligne qui ne correspond à aucun élève.
- **Colloscope et colles** — attendaient la validation du registre, obtenue. **Débloqués**, mais après le lot 6 : une colle est à la fois une séance et une épreuve, et l'articulation des deux ne se tranche qu'une fois les deux tables posées.
- **Emploi du temps et absence matérielle** — étaient bloqués sur la décision de l'ancre. **Tranché le 2 septembre 2026 : l'ancre est la séance.** Devenus les lots 5 et 6 de `classes-seances-assiduite.md`.

## Le schéma 2, réduit à ce qu'il est vraiment

Tranché le 2 septembre 2026 au soir. Le schéma 2 n'était pas bloqué par une question technique — il l'était parce qu'on lui prêtait un travail que l'établissement fait déjà mieux, ailleurs.

**Ce que le schéma 2 est**, une fois la chaîne externe reconnue :

1. Les copies sont corrigées **sur le papier, anonymement**, avec le dispositif du service — impression et lecture de codes-barres, greffon Excel.
2. La levée d'anonymat se fait **au même endroit, hors de la plateforme**.
3. Ce qui revient à la plateforme est une **saisie manuelle des notes par le STAFF**, sur la même grille de report que le schéma 1.

### Révision du 4 septembre 2026 — ce paragraphe est caduc sur deux points

Ce qui précède reste vrai du **papier** : correction manuscrite, levée d'anonymat au centre, aucun dépôt de scans, aucune annotation dans le produit. Deux conclusions tombent.

**1. La différence entre les schémas n'est plus « qui saisit ».** Le service saisit dans les deux. Le motif vient de l'usage, et il est décisif : sous anonymat les copies sont **mélangées**, un correcteur ne reçoit pas les copies de ses classes, et le nom de l'élève ne lui est pas connu au moment où il note. Il ne peut donc pas saisir. Faire du schéma 1 l'exception où il saisirait quand même donnerait deux chemins d'écriture pour un même objet, et un service de scolarité qui ne saurait pas, en regardant une note, qui a le droit de la corriger.

La règle devient donc, sans condition de schéma : **le correcteur remet les copies papier, le service saisit.** La différence entre les deux schémas se réduit à ce qu'elle est physiquement — **la copie porte-t-elle un code d'anonymat** — et c'est la seule chose que `scheme` commande encore.

**2. `ASSESSMENT_RESULT_TRANSCRIBE` est retirée avant d'exister.** Elle n'avait de sens que pour autoriser le STAFF sur les seules épreuves de schéma 2. La condition disparaissant, la capacité aussi : `ASSESSMENT_RESULT_WRITE` passe à **ADMIN + STAFF**, et le TUTOR la perd.

**Le professeur ne perd pas la vue, il perd la plume.** Il garde une **lecture seule sur les résultats des classes dont il a la charge** — donc adossée à `class_teacher` (lot 4bis), qui devient une dépendance de ce changement et non plus seulement du classeur — et un bouton qui **adresse une demande de rectification au service**. On minimise la surface d'écriture pour la raison la plus terre à terre qui soit : deux personnes qui corrigent la même note finissent par se contredire, et le conflit se règle entre humains, pas entre versions.

**Piège à voir tout de suite : `ASSESSMENT_RESULT_WRITE` sert aujourd'hui de laissez-passer en lecture.** Neuf routes du domaine sont gardées par `AGGREGATE ou RESULT_WRITE` — la seconde y signifie « le côté enseignant lit le registre ». Retirer la capacité au TUTOR sans rien d'autre ne le priverait pas seulement de la saisie : il ne verrait plus rien. Le travail réel est donc de **scinder la lecture de l'écriture** (`assessment:read`, tenue par les trois rôles, avec une portée restreinte à ses classes pour le TUTOR, appliquée dans le service comme `requireClass` le fait déjà), et non de déplacer une ligne dans la matrice.

**`assessment.is_anonymous` reste, et ne commande rien.** La colonne est en production depuis le lot 2. Elle dit désormais une seule chose : *cette épreuve a été corrigée anonymement, dehors*. C'est une information de registre, utile à la relecture d'une année ; aucun comportement du produit ne s'y accroche. C'est `scheme` qui commande, elle seule.

## Vocabulaire : collisions à éviter

Le dépôt emploie déjà plusieurs de ces mots pour d'autres choses. Les réutiliser produirait un code impossible à relire.

- **`epreuve` est pris.** C'est une colonne de `exam_paper`, la bibliothèque de sujets de concours (`matiere`, `filiere`, `concours`, `annee`, `epreuve`). Aucun rapport avec la notation. Ne pas nommer la nouvelle entité ainsi.
- **`mark`, `grade`, `gradebook`, `submission` appartiennent à l'axe numérique.** `apps/api/src/services/mark/` est le carnet de notes des exercices, sans autorité sur la notation réelle. Interdits pour le registre.
- **Noms retenus** : table `assessment` (l'épreuve physique), table `assessment_result` (la note d'un élève à cette épreuve), domaine `assessment` pour les dossiers `queries/`, `services/`, `routes/`, `validation/`.

## Invariants

Non négociables. Chacun est couvert par un test dans le lot qui l'introduit. Si une étape semble exiger d'en violer un, s'arrêter et le signaler.

1. **Aucun prédicat d'équipe existant n'accepte STAFF.** Les quinze sites qui testent « ADMIN ou TUTOR » restent inchangés.
2. **STAFF ne franchit ni `orgAdminMiddleware`, ni `courseTeamMemberMiddleware`, ni `cohortTeamMemberMiddleware`.**
3. **Le registre ne joint jamais `submission` ni `exercise`.** Aucune requête du domaine `assessment` ne les mentionne.
4. **Une note d'épreuve n'est écrite que par un ADMIN ou un STAFF, quel que soit le schéma.** Le TUTOR lit les résultats des classes dont il a la charge et n'écrit aucune note ; il demande une rectification. *(Révisé deux fois : le 2 septembre 2026 pour rendre le schéma 2 possible, puis le 4 septembre 2026 — sous anonymat les copies sont mélangées et le correcteur ne sait pas de qui elles sont, donc il ne peut pas saisir ; deux chemins d'écriture selon le schéma auraient été un piège. Voir § Le schéma 2.)*
5. **Aucune ligne `groupmember` n'est créée pour un STAFF.** Contrairement au personnel pédagogique (`resolveCourseGroupMemberId`), le registre n'attribue rien à une appartenance de cours.
6. **Aucune capacité de facturation, de plan ou de SSO pour STAFF.**

---

## Commits — la mémoire du chantier

**Un commit par étape numérotée** (1.1, 1.2, 1.3 …), pas un par lot.

La raison n'est pas la reprise à froid — l'exécution se fait dans une seule session. C'est que **le détail d'une étape figée n'a plus à rester en mémoire de travail** : une fois l'étape committée avec son raisonnement, le contexte peut l'oublier et `git log` la restitue. Un message pauvre annule ce bénéfice : il faut alors garder l'étape en tête faute de pouvoir la relire.

### Mécanique

L'arbre appartient à `deploy`, mais `ubuntu` y a des ACL en écriture, `.git` compris, avec des ACL par défaut pour les fichiers créés ensuite. Rien à préfixer : `git add`, `git commit`, l'édition des fichiers se font directement.

```bash
export PATH="$HOME/.nvm/versions/node/v20.19.3/bin:$PATH"
git add packages/utils/src/constants/roles.ts
git commit -F <fichier-message>
```

Le `PATH` n'est pas facultatif : le Node du système est en 18, le dépôt exige 20.19.3, et `pnpm` n'existe que dans ce nvm-là. Sans cette ligne, la porte `pre-commit` échoue sur un `pnpm: command not found`.

Ajouter les fichiers **un par un**, jamais `git add -A` ni `git add .` : le staging explicite est la dernière relecture de ce qui part.

L'identité est posée sur le dépôt (`MPStar VPS <deploy@mpstar.ma>`), donc un commit est identique quel que soit le compte qui le lance — rien à configurer. **Aucune ligne d'attribution à un outil**, pas de `Co-authored-by` pour Claude, Cursor, Codex ou autre.

Seul `git push` reste hors de portée : les clés GitHub appartiennent à `deploy`. C'est voulu, et de toute façon l'exécutant ne pousse pas (voir plus bas).

### Avant chaque commit

Dans cet ordre, sans en sauter :

1. Si `apps/dashboard/src/lib/utils/translations/en.json` a changé — `cd apps/dashboard && pnpm translate`, puis relire le diff des autres locales et vérifier les variables entre `{}`.
2. `pnpm format:changed`
3. `pnpm format:check` — c'est la porte `pre-commit` de `lefthook.yml`, elle échouera de toute façon.
4. Si des fichiers de `packages/ui/src/**` sont indexés — `pnpm --filter @cio/ui prefix:check:staged`.

Un échec bloque le commit. Ne pas contourner avec `--no-verify`.

### Anatomie du message

Sujet en Conventional Commits, à l'impératif, sous 72 caractères. Puis un corps à quatre rubriques fixes, et un renvoi au plan.

```
feat(roles): add the STAFF role for scolarité

Ce que fait ce commit
  Ajoute STAFF = 4 dans packages/utils/src/constants/roles.ts, la ligne
  correspondante en base (migration 0012, INSERT idempotent) et la
  quatrième entrée du seed.

Pourquoi ainsi
  Un identifiant de plus dans la table role existante, pas un second
  référentiel d'identité : une personne, un compte, une appartenance à
  l'organisation. C'est la matrice de capacités (étape 1.4) qui sépare
  la scolarité de la pédagogie, pas le rôle lui-même.

Ce qui n'est PAS fait
  Aucune garde ne consulte encore STAFF. Les quinze sites « ADMIN ou
  TUTOR » restent intacts — c'est l'invariant 1, pas un oubli.

Suite
  Étape 1.4, la matrice de capacités.

Plan: prd/scolarite/README.md §1.1-1.3
```

La rubrique **« Ce qui n'est PAS fait »** est la plus importante des quatre. Sans elle, une relecture ultérieure prend une abstention délibérée pour un travail inachevé, et « répare » un invariant.

Le renvoi `Plan:` rend l'historique interrogeable : `git log --grep='prd/scolarite'` redonne le chantier entier, `--grep='§1.6'` l'étape à risque et ce qui y a été décidé.

### Ce qu'il faut consigner sans faute

- Toute **décision prise en cours de route** que le plan ne tranchait pas, avec l'option écartée. C'est ce qui coûte le plus cher à retrouver.
- Tout **écart au plan**, avec sa raison. Un écart non consigné devient un mystère à la relecture.
- Toute **surprise du dépôt** : un barrel oublié, un type qui ne s'infère pas, un test voisin qui casse.

### Ce qu'il ne faut pas faire

- **Ne pas amender ni rebaser** un commit déjà fait. Une correction est un commit de plus. L'historique doit dire ce qui s'est réellement passé, erreurs comprises — c'est là qu'est la mémoire.
- **Ne pas pousser.** `git push` est une décision de l'auteur du projet, jamais de l'exécutant.
- **Ne pas committer une étape qui échoue à ses vérifications.**

---

## Lot 1 — Le rôle STAFF

### 1.0 Committer ce plan

Avant toute modification de code, `docs(scolarite): add the STAFF role and grading ledger plan` sur `prd/scolarite/README.md`. Le renvoi `Plan:` des commits suivants pointe alors vers un fichier que le dépôt contient déjà.

### 1.1 La constante

`packages/utils/src/constants/roles.ts` — ajouter `STAFF: 4`. Ne pas réordonner les valeurs existantes.

### 1.2 La migration

Le rôle est une ligne de données, pas un changement de schéma. Générer le fichier avec l'outil pour que le journal reste cohérent :

```bash
pnpm --filter @cio/db db generate --custom --name=staff_role
```

Écrire dedans un `INSERT` idempotent (`ON CONFLICT (id) DO NOTHING`) pour `id = 4`, `type = 'STAFF'`, avec une `description` qui dit ce que le rôle fait : scolarité — planification et agrégation, sans droit sur le contenu pédagogique.

Vérifier que `packages/db/src/migrations/meta/_journal.json` a bien reçu son entrée. Prendre `0010_locale_fr_en.sql` comme modèle de rédaction : ces migrations écrites à la main portent un commentaire d'en-tête qui explique ce qu'elles font et pourquoi une migration générée ne suffirait pas.

### 1.3 Le seed

`packages/db/src/utils/seed/role.ts` — ajouter la quatrième entrée. Le filtre `existingRoleIds` rend l'insertion idempotente, ne pas y toucher.

### 1.4 La matrice de capacités

Fichier neuf : `packages/utils/src/constants/capabilities.ts`.

C'est le cœur du harnais. Les gardes ne comparent plus des rôles, elles demandent une capacité. Sans cela, chaque rôle futur coûte à nouveau un audit complet.

```ts
export const CAPABILITY = {
  COURSE_CONTENT_WRITE: 'course:content:write',
  ASSESSMENT_PLAN: 'assessment:plan',
  ASSESSMENT_RESULT_WRITE: 'assessment:result:write',
  ASSESSMENT_AGGREGATE: 'assessment:aggregate',
  ORG_BILLING: 'org:billing'
} as const;
```

Puis une table `ROLE_CAPABILITIES` associant chaque `ROLE` à ses capacités, et un prédicat `hasCapability(roleId, capability)` qui renvoie `false` pour `null` et pour un identifiant inconnu.

Répartition, telle que la spécification la fixe :

| Capacité | ADMIN | TUTOR | STAFF | STUDENT |
| --- | --- | --- | --- | --- |
| `course:content:write` | oui | oui | non | non |
| `assessment:read` | oui | oui | oui | non |
| `assessment:plan` | oui | non | oui | non |
| `assessment:result:write` | oui | **non** | **oui** | non |
| `assessment:aggregate` | oui | non | oui | non |
| `assessment:delete` | oui | non | non | non |
| `class:teacher:assign` | oui | non | oui | non |
| `org:billing` | oui | non | non | non |

**`assessment:delete`, ajoutée le 4 septembre 2026 :** supprimer une épreuve
efface aussi, par cascade, toutes les notes qui y ont été portées. Planifier et
détruire ne sont pas le même geste, donc la capacité est séparée de
`assessment:plan` : le STAFF ouvre et corrige les épreuves, l'ADMIN est seul à
pouvoir en effacer une. Le même trait que `class:manage` avait déjà tiré pour la
suppression d'une classe. L'écran confirme et dit ce qui est perdu.

**Une capacité de plus, décidée après la livraison de ce lot** : `assessment:result:transcribe` — ADMIN et STAFF, refusée au TUTOR et à l'élève. Elle n'autorise la saisie que sur une épreuve de `scheme = 2`, et cette seconde condition se vérifie dans le service, pas dans la matrice. Voir § Le schéma 2 ; à ajouter quand le schéma 2 sera implémenté, pas avant.

Exporter depuis `packages/utils/src/constants/index.ts` si un barrel y existe déjà ; sinon suivre la façon dont `roles.ts` est exposé.

### 1.5 Le middleware de capacité

Fichier neuf : `apps/api/src/middlewares/org-capability.ts`.

Une fabrique `orgCapabilityMiddleware(capability)` bâtie sur le modèle exact de `apps/api/src/middlewares/org-admin.ts` : lire `orgRoles` depuis le contexte, résoudre `orgId` de la même façon que ce fichier le fait, refuser en 403 avec `ErrorCodes.UNAUTHORIZED`.

Ne pas modifier `org-admin.ts`, `org-team-member.ts` ni `org-member.ts` dans ce lot. Ils restent en place ; les nouvelles routes du lot 2 utiliseront la fabrique.

### 1.6 `progression.ts` — le seul endroit à risque

`packages/core/src/services/course/progression.ts`, lignes 117 et 170, testent `params.roleId !== ROLE.STUDENT`.

**Lire ceci en entier avant de modifier quoi que ce soit.** Le `roleId` reçu ici n'est pas le rôle dans l'organisation : c'est le rôle dans le **groupe du cours**, calculé en `packages/core/src/services/course/course.ts:191`, et il vaut **`null` quand la personne n'est pas membre du cours**. Aujourd'hui, `null !== ROLE.STUDENT` est vrai : c'est par ce chemin qu'un ADMIN d'organisation obtient la vue déverrouillée d'un cours où il n'a pas de ligne `groupmember`.

Transformer ce test en liste blanche `roleId === ADMIN || roleId === TUTOR` **casserait ce cas** : le `null` deviendrait faux et l'administrateur recevrait la vue élève, verrouillée par le séquencement.

Le changement correct exclut STAFF sans toucher à la sémantique du `null` :

```ts
if (params.roleId !== ROLE.STUDENT && params.roleId !== ROLE.STAFF) {
```

Accompagner chaque site d'un commentaire disant pourquoi `null` reste admis. Ne pas « nettoyer » ce point au-delà : requalifier le `null` est un autre chantier, avec son propre risque.

Les trois autres sites en `!== ROLE.STUDENT` — `apps/api/src/services/course/invite.ts:997`, `apps/api/src/services/organization/audience.ts:517`, `apps/api/src/services/course/people.ts:380` — **restent inchangés**. Ils restreignent au lieu d'accorder, donc traitent déjà STAFF correctement.

### 1.7 Les libellés

- `apps/dashboard/src/lib/utils/constants/roles.ts` — ajouter `STAFF` à `ROLE_LABEL` et à `ROLES`.
- `apps/dashboard/src/lib/features/ui/sidebar/footer/menu.svelte:29-31` — ajouter la branche STAFF.
- `apps/dashboard/src/lib/utils/translations/en.json` — nouvelle clé sous `course.navItem.people.roles`, à côté de `admin`, `tutor`, `student`.
- Puis `cd apps/dashboard && pnpm translate`, et **relire le diff des autres locales** : vérifier que les variables entre `{}` sont intactes. Le libellé français attendu est « Scolarité », pas une traduction littérale de *staff*.

### 1.8 Le test d'invariant

Fichier neuf : `apps/api/src/__tests__/staff-role-invariant.test.ts`, sur le modèle des tests voisins (vitest, `pnpm --filter @cio/api test`).

Il doit échouer si quelqu'un accorde un jour à STAFF un droit pédagogique. Au minimum :

- `hasCapability(ROLE.STAFF, CAPABILITY.COURSE_CONTENT_WRITE)` est faux ;
- `hasCapability(ROLE.STAFF, CAPABILITY.ORG_BILLING)` est faux ;
- `hasCapability(ROLE.STAFF, CAPABILITY.ASSESSMENT_AGGREGATE)` est vrai ;
- le prédicat « équipe » d'org (`roleId === ADMIN || roleId === TUTOR`, tel qu'employé par `org-team-member.ts`) refuse `ROLE.STAFF` ;
- `annotateCourseContentWithProgression` appelée avec `roleId: ROLE.STAFF` produit la même sortie qu'avec `ROLE.STUDENT`, **et** avec `roleId: null` produit la sortie déverrouillée. Ce dernier cas est le garde-fou de 1.6.

### Point d'arrêt 1

S'arrêter. Lancer les vérifications de la section correspondante, puis rendre la main pour test sur la plateforme. Ne pas enchaîner sur le lot 2.

---

## Lot 2 — Le registre de notation

Suivre la chaîne de couches de `CLAUDE.md` § *Creating a New Route*, sans raccourci : validation → requête → service → route → enregistrement → build → types front → classe API.

### 2.1 Schéma et migration

Dans `packages/db/src/schema.ts`, deux tables, puis `pnpm --filter @cio/db db generate`.

**`assessment`** — l'épreuve physique :

| Colonne | Notes |
| --- | --- |
| `id` | uuid |
| `organization_id` | FK organisation, non nul |
| `kind` | `'DS'` ou `'COLLE'` |
| `title`, `held_on`, `coefficient` | intitulé, date, coefficient |
| `scheme` | 1 ou 2 — le schéma de correction |
| `is_anonymous` | booléen, n'a de sens que si `scheme = 2` |
| `created_by_profile_id` | FK profil |

**`assessment_result`** — la note :

| Colonne | Notes |
| --- | --- |
| `id` | uuid |
| `assessment_id` | FK, cascade |
| `profile_id` | FK profil — l'élève |
| `value` | numérique, nullable (absence, copie non rendue) |
| `comment` | texte, l'appréciation |
| `reported_by_profile_id` | FK profil — qui a reporté |
| `reported_at` | horodatage |

Unicité sur `(assessment_id, profile_id)`. Index sur `assessment.organization_id` et sur `assessment_result.assessment_id`.

`scheme` et `is_anonymous` sont posés maintenant parce que le registre doit pouvoir dire par quel procédé une épreuve est traitée ; **rien d'autre du schéma 2 n'entre dans ce lot**.

Aucune colonne, aucune clé étrangère vers `submission`, `exercise` ou `course`. Une épreuve appartient à l'organisation, pas à un cours.

### 2.2 Validation

`packages/utils/src/validation/assessment/assessment.ts`, exporté depuis un `index.ts` du dossier, lui-même ajouté à `packages/utils/src/validation/index.ts`.

Schémas `ZCreateAssessment`, `ZUpdateAssessment`, `ZReportResults`. Le report est une opération **en lot** : un tableau de `{ profileId, value, comment }`. Borner `value` entre 0 et 20 ; accepter `null` pour l'absence.

### 2.3 Requêtes

`packages/db/src/queries/assessment/` — un fichier par sujet, plus un `index.ts` qui **réexporte tout ce qui est à côté de lui**. Le dépôt n'expose que le barrel du domaine : `@cio/db/queries/assessment`, jamais un chemin plus profond. Une clé d'export à deux étoiles est invalide et fait échouer la résolution en silence (voir `CLAUDE.md` § *Package exports*).

Fonctions pures, sans validation, avec dans chaque `catch` un `console.error('nomDeLaFonction error:', error)` suivi d'un `throw`.

### 2.4 Service

`apps/api/src/services/assessment/`. Le service compose les requêtes, applique les règles, lève des `AppError`. Aucun accès direct à Drizzle.

Règles à porter ici :

- le report écrit `reported_by_profile_id` depuis la session, jamais depuis le corps de la requête ;
- un report sur une épreuve d'une autre organisation est un 404, pas un 403 — ne pas révéler l'existence de la ligne ;
- le report est idempotent : rejouer le même lot met à jour au lieu de dupliquer (`ON CONFLICT` sur la contrainte d'unicité).

### 2.5 Routes

`apps/api/src/routes/assessment/`, un routeur agrégé dans `index.ts`, monté sur **un seul segment racine** dans `app.ts` : `.route('/assessment', assessmentRouter)`.

Gardes, par la fabrique du lot 1 :

| Route | Garde |
| --- | --- |
| `POST /` — créer une épreuve | `assessment:plan` |
| `PUT /:assessmentId` | `assessment:plan` |
| `DELETE /:assessmentId` — effacer l'épreuve et ses notes | `assessment:delete` |
| `GET /` — liste des épreuves de l'org | `assessment:aggregate` ou `assessment:result:write` |
| `POST /:assessmentId/results` — reporter un lot | `assessment:result:write` |
| `GET /:assessmentId/results` | `assessment:aggregate` ou `assessment:result:write` |

Chaque route renvoie un seul type. Bloc `catch` avec `handleError`.

### 2.6 Build

```bash
export PATH="$HOME/.nvm/versions/node/v20.19.3/bin:$PATH"
pnpm --filter @cio/api^... build && pnpm --filter @cio/api build
```

### 2.7 Types front et classe API

`apps/dashboard/src/lib/features/assessment/utils/types.ts` — types de requête inférés du client RPC, types de réponse via `InferResponseType` puis `Extract<…, { success: true }>`. **Ne jamais** importer un type depuis `@cio/db/queries`, ne jamais définir de type dans un `.svelte.ts`.

`apps/dashboard/src/lib/features/assessment/api/assessment.svelte.ts` — classe étendant `BaseApiWithErrors`, validation Zod côté client avant l'appel, `this.execute<…>()`.

### Point d'arrêt 2

S'arrêter et rendre la main.

---

## Lot 3 — Schéma 1

Aucune table neuve. Deux surfaces sur le registre du lot 2.

### 3.1 La grille de report — TUTOR

Une épreuve, la liste des élèves concernés, une colonne note et une colonne appréciation. Enregistrement en un lot, pas ligne à ligne.

Composer avec `@cio/ui/base/field` : `Field.Group` en conteneur, `Field.Set` par section, chaque contrôle dans un `Field.Field`. Barre d'enregistrement via `Page.SettingsActions`, dernier enfant de `Page.Root`, jamais un bouton en bas de formulaire.

Aucune chaîne en dur : tout passe par `en.json`, puis `pnpm translate`.

### 3.2 La vue d'agrégation — STAFF

Lecture seule : les épreuves de l'organisation, les moyennes par élève pondérées par le coefficient. `font-variant-numeric: tabular-nums` sur les colonnes de chiffres.

Si la page peut dépasser la hauteur de l'écran, monter `ScrollToTop` depuis `@cio/ui/custom/scroll-to-top` avec `label={$t('common.scroll_to_top')}` — ne pas fabriquer de bouton de retour en haut.

### Point d'arrêt 3

S'arrêter et rendre la main.

---

## Vérification, à chaque point d'arrêt

```bash
export PATH="$HOME/.nvm/versions/node/v20.19.3/bin:$PATH"
export NODE_OPTIONS=--max-old-space-size=4096

pnpm --filter @cio/api^... build && pnpm --filter @cio/api build
test -f apps/dashboard/.env || cp apps/dashboard/.env.example apps/dashboard/.env
pnpm --filter @cio/dashboard^... build && pnpm --filter @cio/dashboard build
pnpm --filter @cio/api test
pnpm format:changed && pnpm format:check
```

`NODE_OPTIONS` n'est pas décoratif : sans lui la construction du dashboard tombe en dépassement de mémoire sur cette machine.

Ne rien committer si une étape échoue. Le dernier commit d'un lot porte, en plus de ses quatre rubriques, l'état du lot entier : ce qui est en place, ce qui reste ouvert, ce qui attend le test sur la plateforme. C'est ce commit-là qu'on relira au retour des corrections.

## Plan de test sur la plateforme

À dérouler après chaque point d'arrêt, en cloud (`PUBLIC_IS_SELFHOSTED=false`).

**Après le lot 1**

1. Passer un compte en STAFF en base, se **déconnecter puis reconnecter** (voir les pièges), et vérifier que le libellé « Scolarité » s'affiche.
2. Avec ce compte, tenter une page d'administration d'organisation : refus attendu.
3. Ouvrir un cours : le contenu doit apparaître comme pour un élève, séquencement compris.
4. Avec un compte ADMIN **non membre** d'un cours, ouvrir ce cours : la vue doit rester déverrouillée. C'est la non-régression de 1.6, celle qu'un test vert ne suffit pas à garantir.

**Après le lot 2**, à l'API directement : créer une épreuve en STAFF, reporter un lot de notes en TUTOR, rejouer le même lot et vérifier qu'aucune ligne n'est dupliquée, tenter un report en STAFF et attendre un 403.

**Après le lot 3**, le parcours complet : le TUTOR saisit, le STAFF agrège, la moyenne pondérée est juste.

## Pièges connus

- **Le rôle dans la session est mis en cache une heure.** `orgRoles` est attaché à la session par `customSession` (`packages/db/src/auth.ts:157`) et le cookie est mis en cache pour `maxAge: 60 * 60`. Après un changement de rôle en base, les gardes continuent de voir l'ancien pendant une heure. Se déconnecter et se reconnecter. Ce n'est pas un bogue, et cela fera perdre une demi-journée à qui l'ignore.
- **Les barrels de `@cio/db`.** Un `index.ts` de domaine qui oublie de réexporter un fichier rend ses fonctions introuvables, et un test qui l'importe peut se retrouver silencieusement à zéro test au lieu d'échouer.
- **Un seul `vi.mock` par spécificateur.** Deux appels sur le même module ne fusionnent pas : le second remplace le premier.
- **Les erreurs avalées côté dashboard.** Le motif `typeof result === 'string'` masque tout refus métier et fait retomber le bouton en silence. Ne pas l'introduire dans la nouvelle classe API : traiter le refus et afficher un message.
- **Traductions avant formatage avant staging**, dans cet ordre. Une modification de `en.json` non répercutée bloque la relecture.
