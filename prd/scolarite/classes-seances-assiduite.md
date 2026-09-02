# Scolarité — classes, matières, emploi du temps et assiduité

## Status

- Plan d'exécution. Non implémenté.
- Fait suite à `prd/scolarite/README.md`, dont les lots 1 à 3 sont livrés et déployés.
- Deux décisions prises le 2 septembre 2026, qui débloquent ce plan :
  - **l'ancre de l'assiduité est la séance**, pas la leçon — ce que le README laissait explicitement en suspens (« Emploi du temps et absence matérielle — bloqué sur la décision de l'ancre ») ;
  - **la classe et la matière passent avant les nouveaux modules**, parce que rien de ce qui suit ne tient sans elles.
- Ce plan est écrit dans l'autre sens que le précédent : l'écran d'abord, la table ensuite. Le lot 3 a livré un registre correct que personne ne pouvait relier à une classe ni à une discipline, et une page de moyennes qu'aucune entrée de menu n'annonçait. Ce n'est pas un défaut d'exécution, c'est un défaut de méthode : on a dessiné les tables, puis on a cherché quoi en montrer.

## Le défaut qu'on répare, nommé

Trois symptômes, une seule cause.

1. **Le menu disait le service, pas le travail.** Le groupe « Scolarité » contenait une entrée « Scolarité ». Un intitulé répété à l'identique par son unique enfant occupe une ligne pour ne rien apprendre. Corrigé (`f599633`) : l'entrée s'appelle « Correction des devoirs ».
2. **`/scolarite/moyennes` existait sans entrée de menu.** Page complète, servie, traduite, atteignable seulement par un bouton en bas de la liste des épreuves. Corrigé (`f599633`).
3. **Une épreuve n'appartient qu'à l'organisation.** `assessment` porte `organizationId`, `kind`, `heldOn`, `coefficient`, `scheme`, `isAnonymous` — et rien d'autre. Ni classe, ni matière. **C'est ce point qui n'est pas corrigé, et c'est le lot 4.**

Le troisième explique les deux premiers. Quand la seule dimension d'une épreuve est l'organisation, il n'y a qu'un écran possible — la liste de tout — et il ne peut porter que le nom du service. La navigation n'était pauvre que parce que le modèle l'était.

## L'écran avant la table

Ce que le service de scolarité fait, dans l'ordre où il le fait. Chaque lot ci-dessous existe pour servir une de ces lignes, et aucune table de ce plan n'est justifiée autrement.

| Ce que fait le service | L'écran | Lot |
| --- | --- | --- |
| Constitue ses classes pour l'année | Classes (les cohortes, renommées à l'écran) | 4 |
| Déclare ses matières et leurs coefficients | Matières | 4 |
| Planifie un DS de maths en MPSI 1 le 12 octobre | Correction des devoirs, avec classe et matière | 4 |
| Lit la moyenne d'un élève **en maths**, et celle de **sa classe** | Moyennes, à deux axes | 4 |
| Pose l'emploi du temps de MPSI 1 pour le trimestre | Emploi du temps — grille hebdomadaire par classe | 5 |
| Un professeur consulte ses propres créneaux | Emploi du temps — vue professeur | 5 |
| Le professeur fait l'appel en début de séance | Assiduité — l'appel, une classe en un écran | 6 |
| La scolarité reçoit un justificatif et régularise | Assiduité — le dossier d'un élève | 6 |
| La scolarité voit qui décroche | Assiduité — récapitulatif par classe | 6 |

La dernière ligne est la raison d'être du module. Un service de scolarité ne compte pas les absences pour compter : il les compte pour repérer l'élève qui glisse. Tout écran d'assiduité qui n'aboutit pas à cette lecture-là a manqué sa cible, quelle que soit la justesse de ses tables.

## Ce que ce plan couvre

| Lot | Contenu | Dépend de |
| --- | --- | --- |
| 4 | La classe et la matière — le registre reprend ces deux axes | lots 1–3 |
| 5 | L'emploi du temps — la séance | lot 4 |
| 6 | L'appel sur séance et les justificatifs | lot 5 |

## Ce que ce plan ne couvre pas, et pourquoi

Ne pas commencer ces chantiers, ne pas préparer de tables pour eux, ne pas « prévoir le coup » dans les migrations de ce plan.

- **Les bulletins.** Ils deviennent possibles à la fin du lot 4 (moyenne par matière et par classe) et souhaitables à la fin du lot 6 (l'assiduité y figure). Ils demandent une décision de maquette et de sortie PDF qui n'est pas prise.
- **Le colloscope.** Une colle est à la fois une séance et une épreuve ; l'articulation des deux ne se tranche qu'une fois les deux tables posées. Reprendre après le lot 6.
- **Les salles comme ressource.** Dans le lot 5 la salle est un texte libre. Une table de salles avec détection de conflit est un chantier à part, et l'écrire trop tôt donnerait une contrainte qu'aucune école ne pourrait relâcher.
- **La semaine type et les semaines A/B.** Voir la décision de récurrence au lot 5 : ce plan matérialise des séances, il n'embarque pas de moteur de règles.
- **L'emploi du temps vu par l'élève.** Grande valeur, mais c'est une surface LMS et non dashboard ; à traiter avec la refonte de `/lms`.
- **Le schéma 2** (numérisation, code-barres, annotation) — inchangé, toujours bloqué sur « qui frappe le code-barres ».

## Vocabulaire : collisions à éviter

Le README avait déjà cette rubrique et elle a évité des dégâts. Elle s'allonge, et cette fois trois des collisions sont graves.

- **`session` est pris, et c'est la table d'authentification** (`schema.ts`, `session_id` sur les jetons). Nommer une séance `session` mettrait la table des séances à côté de celle des connexions. **La séance s'appelle `seance`.** Le dépôt a déjà des noms français dans ce domaine — `exam_paper` porte `matiere`, `filiere`, `concours`, `annee`, `epreuve` — donc le précédent existe.
- **`attendance` est pris**, par `group_attendance` : présent/booléen, par *leçon* de cours, sur un `groupmember`. C'est l'assiduité du LMS, servie par `/courses/[id]/attendance`. Elle **reste en place et n'est jamais jointe** par le nouveau domaine. Les deux assiduités coexistent volontairement : l'une dit « a ouvert la leçon », l'autre « était dans la salle ». Confondre les deux est le risque numéro un de ce plan. La nouvelle table s'appelle **`seance_attendance`**.
- **`matiere` existe comme colonne libre** — `exam_paper.matiere`, un `varchar(60)` saisi à la main pour la bibliothèque de sujets. La nouvelle entité est une **table `subject`**, avec un identifiant. `exam_paper.matiere` n'est **pas** migrée dans ce plan ; la divergence est assumée et doit être consignée dans le commit qui crée `subject`, faute de quoi le prochain lecteur croira à un oubli.
- **`cohort` est la classe.** Pas de table `classe`. Voir la décision ci-dessous.
- **Noms retenus** : tables `subject`, `seance`, `seance_attendance` ; domaines `subject`, `timetable`, `attendance-seance` pour `queries/`, `services/`, `routes/`, `validation/`. Le domaine s'appelle `attendance-seance` et non `attendance` parce que `apps/api/src/services/attendance/` est déjà l'assiduité de leçon.

## La décision de fond : la classe est une cohorte

`cohort` est déjà une entité d'organisation, nommée, avec ses membres (`cohort_member`), ses cours (`cohort_course`) et un statut. C'est, trait pour trait, une classe. En créer une seconde dupliquerait l'appartenance, les invitations, le sélecteur et les droits — et il faudrait ensuite maintenir les deux en accord.

**Décision : la classe est une cohorte. Aucune table nouvelle. Le mot « classe » n'existe qu'à l'écran, dans les traductions.**

Ce qu'il faut accepter en connaissance de cause : une cohorte porte un fil d'actualité et des objectifs. Une classe en héritera. Ce n'est pas absurde — une classe avec un fil d'annonces est plutôt un gain — mais c'est un effet de bord, pas une intention, et il doit être écrit dans le commit.

Ce qu'il faut vérifier avant d'écrire la première ligne du lot 4 : qu'une cohorte puisse exister sans cours rattaché. Une classe se constitue en septembre, ses cours viennent après. Si `cohort_course` est requis quelque part dans le parcours de création, le lot 4 commence par lever cette contrainte.

## Invariants

Non négociables. Chacun est couvert par un test dans le lot qui l'introduit.

1. **Le nouveau domaine ne joint jamais `group_attendance`, ni `lesson`, ni `submission`.** L'assiduité de séance et l'assiduité de leçon ne se rencontrent nulle part.
2. **Une `seance` n'est jamais jointe à `session`.** Aucune requête ne mentionne les deux.
3. **Une note et une présence ont le même auteur légitime : le professeur.** `ATTENDANCE_MARK` est accordée à ADMIN et TUTOR, jamais à STAFF — exactement comme `ASSESSMENT_RESULT_WRITE`. Le STAFF régularise, il ne fait pas l'appel.
4. **Une justification n'est jamais posée par un TUTOR.** `ATTENDANCE_JUSTIFY` est accordée à ADMIN et STAFF. La symétrie avec le registre est délibérée : celui qui constate n'est pas celui qui excuse.
5. **Aucune ligne `groupmember` n'est créée par ce plan.** Les élèves sont désignés par `profile_id`, comme `assessment_result` le fait déjà.
6. **Une `seance_attendance` n'existe pas sans `seance`.** Pas d'appel flottant sur une date.
7. **`exam_paper.matiere` n'est pas touchée.** Aucune migration de ce plan ne l'écrit ni ne la lit.

## Lot 4 — La classe et la matière

Le lot le plus ingrat et le plus rentable : il ne crée presque aucun écran neuf, et sans lui les deux suivants n'ont pas d'unité à laquelle se rattacher.

### 4.1 La table `subject`

`organization_id`, `name`, `short_name` (l'étiquette de la grille d'emploi du temps — « Maths », pas « Mathématiques »), `position` pour l'ordre d'affichage, les horodatages d'usage. Unicité sur (`organization_id`, `name`).

Pas de coefficient sur la matière : le coefficient vit sur l'épreuve, et une matière peut peser différemment selon la classe. Si le besoin d'un coefficient par matière et par classe apparaît, il appellera une table de liaison — ne pas l'anticiper ici.

### 4.2 `assessment` reprend ses deux axes

Ajouter `cohort_id` et `subject_id`, **tous deux nullables**.

Nullables, et c'est un choix à défendre : des épreuves existent déjà en production sans classe ni matière. Les rendre obligatoires imposerait un remplissage arbitraire à la migration, c'est-à-dire une donnée inventée dans une colonne que personne ne pourra plus distinguer d'une saisie réelle. Le nul dit la vérité : « on ne sait pas ». L'écran, lui, exige les deux à la création, et signale les épreuves non rattachées avec un moyen de les corriger.

### 4.3 Ce que la grille de report y gagne

Le commit `5e1b222` a ouvert la grille à tous les élèves de l'organisation, faute de mieux. Avec `cohort_id`, la grille s'ouvre **sur la classe de l'épreuve**, avec l'ajout d'un élève hors classe resté possible. C'est la correction d'un pis-aller, pas une fonctionnalité neuve — le dire ainsi dans le commit.

### 4.4 Les moyennes à deux axes

`/scolarite/moyennes` gagne un filtre par classe et une colonne par matière. La moyenne générale reste pondérée par coefficient, les absences toujours exclues et non comptées zéro (comportement du lot 3, ne pas le changer).

### 4.5 Les écrans de gestion

Deux écrans neufs, sobres : **Matières** (liste, création, renommage, ordre) sous la section Scolarité, et **Classes** qui est une vue de cohortes filtrée et renommée — pas une seconde gestion de cohortes.

### Point d'arrêt 4

Éprouver dans l'application : créer deux matières, rattacher une épreuve existante, en créer une neuve, vérifier que la grille s'ouvre sur la classe et que les moyennes se lisent par matière. Une épreuve laissée non rattachée doit rester lisible partout.

## Lot 5 — L'emploi du temps

### 5.1 La décision de récurrence

Deux modèles possibles :

- **A — des séances concrètes uniquement.** L'emploi du temps *est* l'ensemble des séances. Une action « dupliquer la semaine » couvre l'ergonomie. Toute séance se modifie ou s'annule seule, sans exception à gérer.
- **B — une règle hebdomadaire matérialisée.** Un créneau récurrent engendre des séances ; les jours fériés, les semaines A/B et les remplacements deviennent des exceptions au modèle.

**Retenu : A.** B décrit mieux la façon dont une école *pense* son emploi du temps, mais son coût réel n'est pas la règle, ce sont les exceptions — et une école en produit toutes les semaines. A livre un module utilisable en un lot ; B est la voie de croissance, à ouvrir quand la duplication de semaine montrera ses limites, pas avant.

### 5.2 La table `seance`

`organization_id`, `cohort_id` (la classe, non nul), `subject_id` (non nul), `teacher_profile_id` (nullable — un créneau peut être posé avant d'être attribué), `room` (`varchar`, texte libre), `starts_at`, `ends_at` (horodatages avec fuseau), `created_by_profile_id`, horodatages d'usage.

**Pas de colonne `kind` dans ce lot.** Une séance de colle est aussi une épreuve, et `assessment.kind` porte déjà `colle` ; typer les séances maintenant trancherait cette articulation par accident. Elle se tranche au colloscope, après le lot 6.

### 5.3 Les capacités

Ajouter `TIMETABLE_WRITE` à la matrice : ADMIN et STAFF. La lecture de son propre emploi du temps ne demande aucune capacité — un TUTOR voit ses séances, un membre voit celles de sa classe.

### 5.4 Les écrans

**Grille hebdomadaire par classe** : jours en colonnes, heures en lignes, une séance est un bloc portant matière, professeur et salle. C'est l'écran principal, celui qu'on imprime et qu'on affiche.

**Vue professeur** : les mêmes séances, filtrées sur `teacher_profile_id`, en lecture seule pour le TUTOR.

**Création et duplication** : un formulaire (classe, matière, professeur, salle, date, heures) et une action « dupliquer cette semaine sur la période », qui écrit des lignes et le dit — pas de récurrence implicite.

Aucune détection de conflit dans ce lot : ni salle, ni professeur double-affecté. Le signaler à l'écran serait un mensonge de fiabilité tant que les salles sont du texte libre.

### Point d'arrêt 5

Poser une semaine réelle pour une classe, la dupliquer sur un mois, la lire en professeur. Vérifier qu'une séance sans professeur s'affiche sans casser la grille.

## Lot 6 — L'appel et les justificatifs

### 6.1 La table `seance_attendance`

`seance_id`, `profile_id` (l'élève), `status` (énumération : `present`, `absent`, `late`, `excused`), `minutes_late` (nullable), `recorded_by_profile_id`, `recorded_at`, puis le volet régularisation : `justification_reason` (texte), `justified_by_profile_id`, `justified_at`.

Unicité sur (`seance_id`, `profile_id`) — rejouer un appel corrige, il ne duplique pas. C'est le comportement déjà retenu pour le report des notes ; s'en tenir au même contrat.

**La justification reste des colonnes, pas une table.** Une table `absence_justification` se justifierait si un document couvrait plusieurs absences — ce qui arrive. Mais tant qu'aucun fichier n'est stocké, une table de liaison n'ajouterait qu'un niveau d'indirection. Voie de croissance à noter dans le commit, pas à ouvrir.

### 6.2 Les capacités

`ATTENDANCE_MARK` (ADMIN, TUTOR) et `ATTENDANCE_JUSTIFY` (ADMIN, STAFF). Invariants 3 et 4.

### 6.3 Les écrans

**L'appel** : le professeur ouvre sa séance, la classe s'affiche en liste, tout le monde présent par défaut, on marque les exceptions et on valide en une fois. Cet écran doit se tenir sur un téléphone : l'appel se fait debout, en début d'heure.

**Le dossier d'un élève** : ses absences, leur état, un champ de régularisation pour le STAFF.

**Le récapitulatif par classe** : par élève, le nombre d'absences non justifiées sur la période, trié par décroissance. C'est la ligne du tableau de l'introduction dont tout le module dépend — la construire en dernier mais ne pas la sacrifier si le lot déborde. Sans elle, on a livré un cahier d'appel, pas un outil de scolarité.

### Point d'arrêt 6

Faire un appel réel en TUTOR, régulariser en STAFF, vérifier qu'un TUTOR ne peut pas justifier et qu'un STAFF ne peut pas marquer. Lire le récapitulatif et vérifier qu'il désigne bien l'élève le plus absent.

## Vérification, à chaque point d'arrêt

Identique au README : constructions API et dashboard, tests API, `format:check`, avec `NODE_OPTIONS` posé. Ne rien committer si une étape échoue.

Et une exigence de plus, née de ce chantier-ci : **aucun lot n'est clos sur des tests verts seuls.** Chaque point d'arrêt s'éprouve dans l'application déployée, avec les rôles concernés. Les trois défauts que ce plan répare étaient tous invisibles en test et évidents à l'écran.

## Pièges connus

Ceux du README restent valables — le rôle en session mis en cache une heure, les barrels de `@cio/db`, un seul `vi.mock` par spécificateur, les erreurs avalées côté dashboard, traductions avant formatage avant staging. S'y ajoutent :

- **`pnpm translate` ne fonctionne pas sur le VPS** : la clé RapidAPI répond 401. Les clés `fr.json` s'écrivent à la main, en vérifiant que les substituts `{…}` sont préservés à l'identique.
- **Deux assiduités dans le même produit.** À chaque fois qu'un fichier parle d'« attendance », vérifier laquelle. Un import depuis `services/attendance/` dans le domaine de séance est un défaut, pas un raccourci.
- **Committer n'est pas déployer.** Trois commits sont restés invisibles en ligne parce que rien ne les avait déployés. Un lot livré se termine par `mp-run deploy`, et le point d'arrêt se constate sur l'application en ligne.
