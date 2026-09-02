# Espace de cours — ce que le numérique doit être en prépa

## Status

- **Réflexion et cadrage**, pas encore un plan d'exécution découpé en étapes numérotées. Les lots sont esquissés ; les quatre décisions qui les bloquaient sont arbitrées (§ Décisions prises), et une seule reste ouverte : les droits d'un ADMIN sur un cours.
- Se lit après `prd/scolarite/README.md` § **Le cadrage**, qui donne le motif de tout ce qui suit. Ce document en est l'application à l'axe numérique.
- Écrit à partir d'un inventaire du dépôt, pas d'une page blanche. La conclusion principale est là : **l'essentiel existe déjà**, et ce qui manque tient en trois points.

## Le nom : ce n'est pas un LMS

Un LMS organise un parcours, le contraint, le mesure et le certifie. Ce dont une prépa a besoin est plus proche de **Google Classroom** : un endroit où un professeur **publie** ce qu'il a préparé et **ramasse** ce que les élèves rendent. Rien de plus, et surtout rien qui oblige.

La distinction n'est pas cosmétique, elle dit ce qu'on refuse de construire : pas de moteur de parcours, pas de complétion obligatoire, pas de progression verrouillée, pas de tableau de bord qui note l'assiduité numérique. Les fonctionnalités qu'un LMS met en avant sont précisément celles qui, ici, feraient fuir les professeurs et surchargeraient des élèves qui ont déjà 36 heures de cours par semaine.

Le code garde ses noms — `course`, `lesson`, `exercise`, la route `/lms`. Les renommer n'est pas le sujet et coûterait cher pour rien. Le mot compte dans la copie produit et dans les arbitrages, pas dans le schéma.

**SCORM** : `prd/scorm-support/` existe comme plan, non implémenté, et vise des acheteurs entreprise. Rien ici ne doit travailler contre. Rien ici n'en dépend non plus : une prépa n'a aucun usage de SCORM.

## L'inventaire : ce qui existe déjà

C'est la section utile. Chaque besoin exprimé, en face ce que le dépôt offre aujourd'hui.

| Le besoin | Ce qui existe | Où |
| --- | --- | --- |
| Un cours en leçons | `course`, `course_section`, `lesson` (ordre, section, slug, `is_unlocked`) | `schema.ts` |
| Les documents du prof (PDF) | `lesson.documents` (jsonb : nom, clé, `assetId`, taille) + `asset` / `asset_usage` | `schema.ts:979` |
| Vidéos, diapos | `lesson.videos` (YouTube, upload, Drive, générique), `lesson.slideUrl`, transcriptions | `schema.ts:979` |
| **Markdown pré-rendu avec MathJax** | `lesson_resource` et `exam_paper_resource` : `content_html` + `source_markdown` + `math.preamble/packages` + `math_errors` | `schema.ts:3953`, `3908` |
| Quizz de fin de leçon | `exercise` (`due_by`, `allow_multiple_attempts`, `pass_threshold`, `completion_policy`, affichage par section) | `schema.ts:1200` |
| Types de questions | 14 types, dont **`FILE_UPLOAD`**, `NUMERIC`, `TEXTAREA`, `ORDERING`, `FILL_BLANK` | `seed/questionType.ts` |
| Remises et notes | `submission` (`total`, `feedback`, `grading_state`, `reviewer_id`, statut Submitted / In Progress / Graded), `question_answer` | `schema.ts:583` |
| Correction manuelle + appréciation | Points par réponse **et** appréciation globale, écrits en une transaction | `services/submission/submission.ts:854` |
| Carnet de notes | `services/mark/` (gradebook) — **sans autorité** sur la notation réelle | `apps/api/src` |
| Bibliothèque de sujets de concours | `exam_paper` (matière, filière, concours, année, épreuve) + `exam_paper_resource` (énoncé / corrigé, PDF ou markdown, visibilité, publication) | `schema.ts:3851` |
| Progression libre | `course.metadata.progressionMode`, qui accepte `'free'` — le mode libre existe déjà | `schema.ts:711` |
| Embarquement de vidéos tierces | `prd/embed-link-platforms.md` (Twitter/X, Vimeo), lecteur `slide.svelte` | `prd/`, `features/course` |

**Le pipeline markdown que vous vouliez mettre en place existe déjà**, et pas en prototype : il tourne sur deux tables, il conserve la source pour pouvoir tout re-rendre si le moteur ou le thème changent, il garde le préambule et les paquets TeX de l'auteur, et il consigne ce que MathJax n'a pas su composer plutôt que de livrer du TeX brut en silence. Le « plan à part » n'a donc pas à construire une chaîne : il n'aura qu'à **étendre celle-là** à un troisième porteur. C'est une économie considérable, et c'est la principale surprise de l'inventaire.

## Ce qui manque vraiment

Trois choses. Le reste est de l'assemblage.

1. **La fermeture à l'échéance.** `exercise.due_by` existe, mais **ne ferme rien** : elle sert uniquement à étiqueter une remise comme faite à l'heure ou en retard (`isSubmissionEarly`, `services/submission/submission.ts:432`). Un élève peut rendre trois semaines après. C'est le manque n° 1 pour les devoirs libres.
2. **Un support de publication hors leçon.** Tout document est aujourd'hui rattaché à une leçon. Une série d'exercices, un sujet de concours hors bibliothèque, une documentation thématique n'ont pas de place naturelle.
3. **L'embarquement de page web.** Il n'existe que pour les vidéos, dans le lecteur de leçon.

## Les décisions de fond

### 1. Le devoir libre est un exercice, pas une entité nouvelle

Un devoir maison, c'est : un énoncé, une échéance, une copie déposée en fichier, et parfois une appréciation en retour. Mis en face de l'inventaire, c'est **un `exercise` portant une question `FILE_UPLOAD`**, avec `due_by`, correction manuelle et `submission.feedback`. Tout est là sauf la fermeture.

Créer une table `assignment` à côté dupliquerait la remise, la correction, le carnet de notes et les droits — et il faudrait ensuite maintenir les deux en accord. Même raisonnement que « la classe est une cohorte » dans le plan scolarité, et même conclusion.

Ce qu'il faut accepter en connaissance de cause : les devoirs libres apparaîtront dans le carnet de notes des exercices. Ce n'est pas grave — **ce carnet n'a aucune autorité** — mais c'est un effet de bord à écrire, pas à découvrir.

**Le professeur n'a aucune obligation de corriger.** C'est l'usage : on ramasse les devoirs libres, on n'en corrige qu'une partie. Une remise jamais corrigée est donc un **état terminal normal**, pas une tâche en attente. Aucun compteur « 37 copies à corriger », aucune relance, aucun badge rouge. Un produit qui culpabilise un professeur de prépa sur sa charge de travail a perdu d'avance — c'est la règle des minutes appliquée à l'écran d'accueil.

### 2. L'échéance ferme, mais ne punit pas

La fermeture est une **option par devoir, désactivée par défaut** : le professeur décide s'il veut fermer. Elle se vérifie **dans le service**, jamais seulement à l'écran — une fermeture qui n'existe que dans l'interface n'est pas une fermeture.

Une copie non rendue ne vaut pas zéro. Elle vaut **rien du tout** : absence de donnée, exactement comme `assessment_result.value = null` dans le registre. Aucune note automatique, aucune pénalité calculée. La doctrine est déjà posée côté scolarité, elle vaut ici.

Il faudra une **réouverture pour un élève** — le cas se présentera dès la deuxième semaine, et sans lui quelqu'un appellera l'administrateur. Un acte explicite, tracé, sur une remise et une seule.

### 3. Le quizz ne verrouille rien

Facultatif deux fois : le professeur peut ne pas en créer, l'élève peut ne pas le faire. Il ne conditionne l'accès à rien.

Bonne nouvelle de l'inventaire : `course.metadata.progressionMode` accepte déjà `'free'`, et `progression.ts` sait le lire. **Rien à construire** — il faut seulement s'assurer que les cours de prépa sont créés en mode libre, et probablement en faire le défaut de l'organisation. Voir les décisions ouvertes.

### 4. Le classeur : deux natures, pas un type par usage

Séries d'exercices, sujets de concours, documentations hors scolarité : ce sont trois **usages**, pas trois types de données. Ce sont des fichiers et des liens. Une table par usage donnerait trois schémas identiques et trois écrans à maintenir.

Une table **`class_material`** — le nom est libre dans le dépôt : `title`, `kind` (`file` | `link`), `position`, la référence au fichier ou l'URL. L'usage se lit dans le titre et le rangement, pas dans le schéma.

**Le public est un ensemble de classes, pas une classe.** Une table de liaison `class_material_cohort`, jamais une colonne `cohort_id` unique : publier le corrigé d'un DS commun est **un seul geste** qui atteint toutes les classes du niveau. Voir `prd/scolarite/classes-seances-assiduite.md` § La décision de fond, où le même raisonnement s'applique à `assessment`.

À ne pas confondre avec `exam_paper` : la bibliothèque de sujets est un inventaire **structuré et cherchable** par matière, filière, concours et année, avec énoncé et corrigé séparés. Un sujet déposé dans un classeur de cours est un document parmi d'autres. Les deux coexistent, et un professeur choisira selon qu'il veut cataloguer ou simplement distribuer.

### 5. L'embarquement de page web : ce que le web permet réellement

Il faut le dire avant de le promettre : **la majorité des sites refusent d'être encadrés** (`X-Frame-Options: DENY`, `frame-ancestors`). Un « embarquez n'importe quelle URL » générique produirait des cadres vides, sans message d'erreur, et le professeur conclurait que le produit est cassé.

La conception honnête :

- **Par défaut, une carte-lien** : titre, domaine, ouverture dans un onglet. Cela marche toujours, et c'est ce que Google Classroom fait dans la grande majorité des cas.
- **L'embarquement pour une liste d'hôtes connus** qui l'autorisent et qui servent en prépa : YouTube, Google Docs / Slides / Drive, Desmos, GeoGebra, Vimeo. Étendre le motif de `prd/embed-link-platforms.md` plutôt que d'inventer un second mécanisme.
- **La CSP doit lister ces hôtes en `frame-src`**, sinon l'embarquement échoue en silence. C'est le piège déjà rencontré sur les envois présignés : une directive absente ne produit pas d'erreur lisible, elle produit un blanc.

Invariant qui en découle : un hôte hors liste **dégrade en lien**, jamais en cadre vide.

## Les lots, esquissés

| Lot | Contenu | Coût attendu |
| --- | --- | --- |
| A | La fermeture à l'échéance, la réouverture par élève, et le devoir libre assemblé à partir de l'existant | faible — une colonne, une garde de service, un écran |
| B | Le classeur de la classe : `class_material`, fichiers et liens | moyen — une table, un écran de gestion, un écran de lecture |
| C | L'embarquement : liste d'hôtes, carte-lien par défaut, `frame-src` | moyen — surtout de la CSP et des cas limites |
| D | Généraliser le markdown pré-rendu aux matériaux du classeur | plan à part ; le socle existe (`lesson_resource`) |

L'ordre n'est pas indifférent : A rend le produit utilisable pour les devoirs maison dès la première livraison, et c'est de loin le meilleur rapport valeur/effort du dossier.

## Ce que ce plan ne couvre pas

- **SCORM** — planifié ailleurs, ne rien faire contre, ne rien en attendre.
- **La refonte de `/lms`** et la vue élève de l'emploi du temps.
- **Le pipeline markdown généralisé** — plan à part, mais son socle est déjà en production.
- **La correction en ligne des copies.** Un devoir libre se rend en fichier et se commente ; il ne s'annote pas dans la plateforme. L'annotation de copies est le schéma 2 de la scolarité, bloqué sur une autre décision. Ne pas rapprocher les deux chantiers.

## Invariants

1. **Aucune note du numérique n'entre au registre ni au bulletin.** Ni un quizz, ni un devoir libre. Le carnet de notes des exercices reste sans autorité.
2. **Aucun mécanisme numérique n'est obligatoire pour l'élève.** Ni quizz, ni complétion, ni progression verrouillée, ni présence en ligne.
3. **Aucune surface n'ajoute une tâche récurrente au professeur.** Pas de file « à corriger », pas de relance, pas de compteur de retard.
4. **`class_material` ne joint jamais `assessment`.** Le classeur d'une classe ignore le registre de notation.
5. **Un hôte non listé dégrade en lien**, jamais en cadre vide.
6. **Les évaluations ne se partagent pas.** Un support ou un devoir diffusé à plusieurs classes garde ses remises, ses notes et ses appréciations visibles du seul professeur qui l'a publié. Le partage porte sur ce qui est distribué, jamais sur ce qui remonte.
7. **Rien n'est verrouillé par défaut.** `progressionMode` absent vaut `free`, `lesson.is_unlocked` vaut `true`. Un test fige les deux.

## Décisions prises

Arbitrées le 2 septembre 2026. Deux d'entre elles ne demandent aucun code : le dépôt fait déjà ce qu'elles décrivent.

### 1. Le verrouillage se règle par leçon, et rien n'est verrouillé par défaut

**Déjà en place, rien à construire.** `computeProgressionAccess` (`packages/utils/src/functions/course-progression.ts`) applique deux verrous indépendants :

- **`teacher_locked`** — `lesson.is_unlocked`, par leçon, défaut `true`. Il agit **dans les deux modes**, donc un professeur peut fermer une leçon précise sans rien imposer au reste du cours. C'est exactement le réglage par leçon demandé.
- **`progression_blocked`** — ne s'applique qu'en mode `sequential`. Et une leçon dont `completion_policy` vaut `'none'` **ne bloque jamais** la suivante : c'est un second réglage par leçon, cette fois pour dire « celle-ci ne conditionne rien ».

Le défaut est déjà `free` : `course.metadata.progressionMode` est lu partout en `?? 'free'` — dans `services/course/access.ts:23`, `core/services/course/progression.ts:140`, `course.ts:190`, et jusque dans la page de réglages du dashboard. Un cours créé sans rien préciser est libre.

**À faire : rien, sauf vérifier.** Le lot A doit se contenter d'un test qui fige ce comportement, pour qu'un défaut `sequential` ne soit jamais introduit par inadvertance. C'est l'invariant 2 rendu exécutable.

### 2. Le classeur appartient à la classe

`course_material` devient **`class_material`, porté par les classes**, pas par le cours. C'est l'unité vivante en prépa : un document « pour la MPSI 1 » n'appartient à aucun cours en particulier, et c'est là que l'élève ira le chercher.

**Le partage à plusieurs classes n'est plus une suite : c'est le cas normal.** Les DS d'un centre sont communs à toutes les classes d'un niveau, et publier un corrigé doit être un seul geste. Le lot B naît donc avec une table de liaison, pas avec une colonne unique qu'on élargirait plus tard. Le sélecteur propose « toutes les MPSI » comme **filtre sur `cohort.niveau`**, résolu au moment du choix — ce sont les classes qui sont enregistrées, jamais le filtre.

Ce que cela suppose du lot 4 de la scolarité : la colonne `cohort.niveau` et la table `class_teacher`, qui définit « ses classes » pour un professeur. Sans la seconde, la valeur par défaut du sélecteur n'est adossée à aucune donnée.

⚠️ **Collision de vocabulaire à trancher avant d'écrire la table.** Le plan scolarité a décidé que **la classe *est* la cohorte** (`prd/scolarite/classes-seances-assiduite.md` § La décision de fond). « Partager avec toutes les classes MPSI » désigne donc un groupement **au-dessus** de la cohorte, que le mot « cohorte » ne peut pas nommer sans rendre le schéma illisible.

Le mot juste est **niveau**, pas filière. MPSI n'est pas une filière : c'est la première année de la filière MP, et « MPSI 1 » et « MPSI 2 » sont deux classes du **même niveau**. La taxonomie complète — cinq filières, neuf niveaux, PCSI commune à deux filières — est posée dans `prd/scolarite/classes-seances-assiduite.md` § Le corollaire, et une cohorte y gagne une colonne `niveau`. Le partage se fera donc **par niveau**, en s'appuyant sur cette colonne, et non sur un groupement nouveau : `program` groupe des cours, `tag_assignment` étiquette des cours, ni l'un ni l'autre ne groupe des classes.

C'est une simplification par rapport à ce que ce document annonçait : il n'y a **pas** de chantier « groupement de classes » à ouvrir. Une fois la colonne `niveau` posée au lot 4 de la scolarité, partager un classeur à toutes les MPSI est un filtre, pas une table.

**Seul le professeur qui publie voit les évaluations.** Un document ou un devoir partagé à plusieurs classes ne partage pas ses remises : les copies, les notes et les appréciations restent visibles du seul auteur. C'est un invariant, pas un réglage — voir l'invariant 6 et la réserve ci-dessous.

### 3. Le cours appartient au tuteur

- **STAFF n'accède à aucun cours.** Déjà garanti : invariants 1 et 2 du plan scolarité, `orgTeamMemberMiddleware` et `courseTeamMemberMiddleware` refusent STAFF, et `progression.ts` l'exclut explicitement de la vue déverrouillée.
- **ADMIN en lecture seule : ce n'est pas ce que fait le code.** `courseTeamMemberMiddleware` s'appuie sur `isCourseTeamMemberOrOrgAdmin` : **un administrateur d'organisation franchit la garde d'écriture de n'importe quel cours**, au même titre qu'un membre de l'équipe. Il peut modifier les leçons, les exercices, et lire les remises de tout le monde. Ce n'est pas un oubli, c'est le modèle standard « l'admin peut tout dans son organisation » — mais il contredit à la fois la propriété du tuteur et la règle « seul le professeur qui publie voit les évaluations ».

  Restreindre l'ADMIN à la lecture est **une décision de produit, pas un ajustement** : elle touche toutes les routes d'écriture de cours, et il faudrait décider ce qu'il advient d'un cours dont le tuteur quitte l'établissement. À trancher avant le lot B, qui est le premier à créer une surface où la question se pose.

### 4. Un seul carnet de notes, différencié par étiquette

Quizz et devoirs libres se lisent **mêlés**, chaque ligne portant son étiquette. Techniquement ce sont déjà les mêmes lignes : un devoir libre est un `exercise` (décision 1 des décisions de fond), donc il entre dans `services/mark/` sans rien faire.

**Ce qui manque : de quoi étiqueter un exercice.** `tag_assignment` n'étiquette que des cours — sa colonne `course_id` est `NOT NULL` avec une clé étrangère vers `course` et une contrainte d'unicité sur (`tag_id`, `course_id`). Elle ne peut pas porter un exercice sans être défaite.

Deux voies, à trancher au lot A :

- **Une colonne fermée sur `exercise`** — `kind` valant `quiz` ou `homework`. C'est ce que fait déjà le registre avec `assessment.kind`, c'est fiable pour filtrer et trier une colonne de carnet, et cela coûte une colonne.
- **Des étiquettes libres**, en généralisant `tag_assignment` à d'autres porteurs. Plus souple, nettement plus cher, et une colonne de carnet triée sur du texte libre se dégrade vite.

**Recommandé : la colonne fermée d'abord**, les étiquettes libres par-dessus si le besoin se confirme. L'une n'empêche pas l'autre ; l'inverse n'est pas vrai.
