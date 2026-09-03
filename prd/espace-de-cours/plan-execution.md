# Espace de cours — plan d'exécution

## Status

- Plan d'exécution. Rédigé le 2 septembre 2026 au soir, après l'arbitrage des six décisions restantes.
- **Lot A livré et déployé le 3 septembre 2026** (`b4bec95`), en dix commits, de `d3843b0` à `b4bec95`. Les trois défauts que l'audit avait trouvés sont fermés : les quinze écritures de contenu, le carnet de notes, les commentaires de leçon. **Son point d'arrêt reste à éprouver dans l'application** — voir la liste ci-dessous, elle demande quatre comptes.
- Reste ouvert au lot A, et assumé : toutes les surfaces d'édition passent désormais par `RoleBasedSecurity`, mais une page qui afficherait une commande hors de ce composant n'est pas couverte. À vérifier à l'usage plutôt qu'à la lecture.
- **Lot B livré et déployé le 3 septembre 2026** (`8ba6c52`) : le schéma (migrations 0014 et 0015), l'API du devoir libre, la fermeture à l'échéance, la prolongation, la correction en trois champs, les écrans de création, du professeur et de l'élève, la nature remontée au carnet, la porte de plan. **Deux manques connus**, qui ne ferment aucune porte mais se verront à l'usage : le bouton de dépôt de l'élève n'est pas encore câblé sur l'écran du devoir (la chaîne existe, la commande manque), et la liste des remises n'affiche ni le nom de l'élève ni le lien vers sa copie.
- **Lot D décidé et posé** : `EMBEDDABLE_HOSTS`, `resolveEmbedRendering`, le `frame-src` aligné et un test qui compare les deux listes. Le composant qui rend la carte-lien ou le cadre suivra avec le lot C, son premier porteur.
- **Lot F ouvert le 3 septembre 2026**, après une visite du site compte par compte : le lot A a fermé les routes, il n'a pas assaini les écrans. Un rôle se voit encore proposer des commandes que l'API refuse. **Passe STAFF livrée, puis corrigée le soir même** sur les cohortes — voir § F.1 corrigé. TUTOR, ADMIN et élève restent à visiter. Voir § Lot F.
- **Lot C non commencé, et c'est délibéré.** Il s'appuie sur `cohort.niveau` et `class_teacher`, que les lots 4 et 4bis de la scolarité n'ont pas encore livrés. Écrire ses écrans maintenant reviendrait à bâtir sur des tables inexistantes ; l'arbitrage 10 le disait déjà.
- **Aucun des deux lots n'a été éprouvé dans l'application avec des sessions réelles.** Les constructions passent, 213 tests passent, le déploiement est sain — ce qui ne remplace pas un professeur qui crée un devoir et un élève qui le rend.
- Se lit après `README.md` de ce dossier (le cadrage et les décisions) et après `prd/scolarite/README.md` § **Le cadrage**. Ce document ne rediscute aucune décision : il les exécute.
- Les conventions de commit, de vérification et les pièges connus sont ceux de `prd/scolarite/README.md` §§ *Commits*, *Vérification*, *Pièges connus*. Ne pas les recopier ici, les appliquer.
- **Un défaut de sécurité a été découvert en écrivant ce plan** — voir § Le défaut découvert. Il déplace un lot en tête.

## La méthode : l'écran commande, l'API suit

Le plan scolarité précédent a livré un registre correct que personne ne pouvait relier à une classe, et une page de moyennes qu'aucune entrée de menu n'annonçait. La cause était une méthode : on dessinait les tables, puis on cherchait quoi en montrer.

Ici, **le métier est le point d'entrée**. Chaque étape s'écrit dans cet ordre, et le respecte à l'exécution :

1. **Le geste** — ce que le professeur ou l'élève fait, dit dans les mots du métier, sans nom de table.
2. **L'écran** — la surface, ses états, ce qu'elle n'affiche pas.
3. **Ce que l'API doit rendre** — la forme exacte des données que cet écran réclame, **un seul type par route**. Si l'écran n'en a pas besoin, la route ne le rend pas.
4. **Les couches** — validation → requêtes → service → route → build → types front → classe API, selon `CLAUDE.md` § *Creating a New Route*.
5. **Le test**, puis le point d'arrêt.

Les points 1–3 sont l'ordre de **conception** ; le point 4 reste l'ordre d'**implémentation** du dépôt. Les deux ne se contredisent pas : on décide ce que la route doit rendre en regardant l'écran, puis on la construit de bas en haut. Ce qui est interdit, c'est l'inverse — construire une route « complète » et chercher ensuite l'écran qui l'utilisera. **Aucune route spéculative, aucun CRUD « au cas où ».**

## Les arbitrages de ce plan

Énoncés ici, avec l'option écartée, parce que ce sont eux qu'on cherchera à relire.

1. **Les lots sont renumérotés, et les droits passent en tête.** Le README annonçait A (le devoir libre) puis « A bis » (les droits). L'audit a montré que la garde d'écriture des exercices est ouverte à n'importe quel membre du cours, élèves compris : ce n'est plus un arbitrage de produit, c'est un défaut à réparer avant d'ajouter des surfaces d'écriture. Les droits deviennent le **lot A**, le devoir libre le **lot B**, le classeur **C**, l'embarquement **D**, le markdown généralisé **E**.
2. **La fermeture n'est pas une colonne de plus sur la remise, c'est une petite table d'exception.** Une prolongation est accordée **avant** qu'une remise existe — l'élève n'a rien rendu, c'est tout le problème. Une colonne sur `submission` n'aurait donc rien à porter. Retenu : `exercise.enforce_due_by` (booléen, faux par défaut) et une table `exercise_extension` (exercice, élève, nouvelle échéance, auteur, date). Écarté : réutiliser `submission` ou allonger `due_by` pour toute la classe, ce qui prolongerait pour ceux qui ont déjà rendu.
3. **Le devoir libre a sa propre route de création.** Le geste est « publier un énoncé et attendre des copies » ; il crée un exercice **et** sa question `FILE_UPLOAD` implicite, en une transaction. Élargir `POST /course/:courseId/exercise` obligerait le client à connaître la mécanique des questions — exactement ce que la décision 4 du cadrage interdit de montrer. C'est l'application directe de « l'API s'adapte à l'écran ».
4. **`exercise.kind` prend `quiz` par défaut.** Les exercices existants *sont* des quizz : le défaut dit la vérité, il n'invente rien. Même doctrine que `points_total = 20` à la migration du registre.
5. **Le devoir libre suit la porte de plan de `FILE_UPLOAD`.** Ce type de question est premium (`packages/question-types/src/premium-question-types.ts`) et masqué sur le plan BASIC. Créer la question implicitement ouvrirait une porte dérobée : l'entrée « Devoir libre » est donc masquée dans les mêmes conditions. Écarté : ignorer la porte au motif que la prépa est en ENTERPRISE — le produit n'est pas mono-client.
6. **Aucune correction question par question sur un devoir libre.** L'écran de correction d'un DL a **trois champs et pas un de plus** : une note, une appréciation globale, et **un fichier en retour** — la copie annotée. Un DL est souvent un sujet d'une vingtaine de questions, corrigé comme un DS mais avec moins de rigueur ; le détail vit dans les annotations portées sur la copie, hors de l'application. Modéliser ces questions coûterait vingt saisies pour une information déjà écrite à la main. La correction par réponse existe et reste pour les quizz.
7. **Le retour annoté se range comme le dépôt de l'élève** : une colonne `submission.feedback_file` en jsonb (clé de fichier, nom, type, taille), remplie par la chaîne d'envoi présigné de documents et relue par la même génération d'URL présignée. Écarté : `asset` + `asset_usages`, et **pas** parce que cela ferait deux façons d'attacher un fichier — les deux dépôts vivent dans deux vues aux champs déjà disjoints, un champ « note » n'ayant aucun sens chez l'élève. Deux raisons de fond, elles :
   - **`asset_usages.target_id` est un `text` sans clé étrangère.** Rien ne rattacherait la copie annotée à la remise : supprimer une remise laisserait une ligne orpheline, à nettoyer à la main. Une colonne sur `submission` disparaît avec elle.
   - **Un `asset` entre dans la médiathèque de l'organisation** (`GET /organization/assets`, les cartes et le compteur de stockage du gestionnaire de médias). Les copies corrigées des élèves s'y rangeraient à côté des vidéos de cours, listables et supprimables par qui ouvre cet écran.

   La seconde raison est en réalité la première, et elle vient du métier, pas du schéma : **une copie et son retour annoté sont privés** — l'élève, le professeur du cours, l'ADMIN, personne d'autre (invariant 10 du cadrage). Un fichier qui doit rester entre trois personnes n'a rien à faire dans un inventaire d'organisation. Le choix de stockage découle de cette règle ; il ne la fixe pas.

**Ce que le dépôt fait déjà, et qu'il ne faut pas casser.** `listExerciseSubmissionsOverview` (`services/submission/submission.ts:349`) rend à un élève **sa seule** remise et à un membre d'équipe ou un ADMIN **toutes** les remises ; les routes de correction sont toutes en garde d'équipe. La confidentialité est donc en place aujourd'hui. Le lot A doit la laisser exactement ainsi : ni durcir ce site (l'ADMIN y a droit), ni l'élargir.
8. **La note d'un devoir libre est sur 20.** Pas de total à fixer, pas de champ « noté sur », pas de mise à l'échelle : le professeur reporte une note sur 20, comme il le fait au registre. La borne redevient donc une affaire de **validation** — `0..20` dans le schéma Zod, sans que le service ait à lire quoi que ce soit. Écarté : un total libre porté par les `points` de la question implicite, qui ajoutait un champ à un écran qu'on veut nu.
9. **Un cours ne gagne pas de colonne « propriétaire ».** La propriété se lit dans l'équipe du cours (`groupmember`), et la transmission d'un cours est un changement d'équipe. Écarté : une colonne `owner_profile_id`, qui aurait créé une seconde vérité à tenir en accord avec l'équipe.
10. **Le lot C sera re-spécifié avant d'être exécuté.** Le classeur s'appuie sur `cohort.niveau` et `class_teacher`, livrés par les lots 4 et 4bis de la scolarité. Écrire aujourd'hui ses écrans en détail produirait une spécification à réécrire ; ce plan en fixe la forme et les invariants, pas les étapes numérotées.

## L'ordre d'exécution, entre les deux chantiers

Les deux plans se croisent. L'ordre qui minimise le travail refait :

| Rang | Lot | Pourquoi là |
| --- | --- | --- |
| 1 | **Espace de cours A** — les droits | Un défaut ouvert, et il est moins cher de classer 49 gardes avant d'en ajouter |
| 2 | **Espace de cours B** — le devoir libre | Meilleur rapport valeur/effort du dossier, aucune dépendance |
| 3 | **Scolarité 4** — classe, matière, trimestre, grilles | Rien de la scolarité ne tient sans lui |
| 4 | **Scolarité 4bis** — `class_teacher` | Donne un sens à « ses classes » |
| 5 | **Espace de cours C** — le classeur | A besoin de 4 et 4bis ; re-spécifié à ce moment-là |
| 6 | **Scolarité 5, 6, 7** — emploi du temps, appel, API du bulletin | Chaîne continue |
| 7 | **Espace de cours D** — l'embarquement | Indépendant, le moins urgent |

Un point d'arrêt sépare chaque lot, et chaque lot se termine par un déploiement : trois commits sont déjà restés invisibles en ligne faute de `mp-run deploy`.

## Les deux défauts découverts par l'audit

Relevés le 3 septembre 2026 à l'étape A.1, vérifiés route par route (§ Annexe A). Ils se traitent comme des correctifs, pas comme des améliorations, et ils sont la raison d'être du lot A.

### 1. L'écriture du contenu de cours est ouverte aux élèves

`courseMemberMiddleware` autorise **tout membre du cours**, élèves compris. `courseMemberOrAutomationKeyMiddleware` ne contrôle des portées que pour une clé d'automatisation et retombe sur lui pour une session ordinaire (`middlewares/course-member-or-automation-key.ts:16`). **Quinze routes d'écriture de contenu** sont montées sur l'un des deux :

| Fichier | Routes ouvertes en écriture |
| --- | --- |
| `routes/course/section.ts` | `POST /`, `POST /promote-ungrouped`, `PUT /:sectionId`, `DELETE /:sectionId`, `POST /reorder` |
| `routes/course/lesson.ts` | `POST /`, `PUT /:lessonId`, `DELETE /:lessonId`, `POST /reorder` |
| `routes/course/exercise.ts` | `POST /`, `POST /from-template`, `PUT /:exerciseId`, `DELETE /:exerciseId` |
| `routes/course/lesson-language.ts` | `POST /`, `PUT /:locale` |

Les handlers ne compensent pas : ils appellent directement `createLesson` (`lesson.ts:152`), `createCourseSection` (`section.ts:22`), `updateLessonService`, `deleteExerciseForCourseService`. Une seule exception partielle — `PUT /exercise/:exerciseId` vérifie l'équipe **si et seulement si** `isUnlocked` figure dans le corps (`exercise.ts:239`), ce qui protège le verrou et rien d'autre.

Un élève inscrit peut donc, par l'API, supprimer une leçon, réordonner un chapitre ou effacer un exercice. Le dashboard ne le lui propose pas ; l'API l'accepte.

### 2. Le carnet de notes de la classe est lisible par un élève

`routes/course/mark.ts:9` et `:18` — `GET /course/:courseId/mark/gradebook` et `GET /course/:courseId/mark`, sous `courseMemberMiddleware`. Les services ne reçoivent que le cours : `getGradebook(courseId)`, `getMarks(courseId)`, **aucun filtre par élève**.

Un élève lit donc les notes de tous ses camarades. C'est le même principe que celui posé pour les copies : **une note appartient à l'élève, à son professeur et à l'ADMIN** (invariant 10 du cadrage). Ce défaut-ci n'est pas une question d'intégrité mais de confidentialité, et c'est le plus grave des deux.

### Le compte exact des gardes

Le README annonçait « 49 montages » : c'était le nombre brut de lignes citant `courseTeamMemberMiddleware`, imports compris. Le décompte réel, par montage de route :

| Garde | Montages | Rôle après le lot A |
| --- | --- | --- |
| `courseTeamMemberMiddleware` | 34 | Devient strict (équipe du cours seule) |
| `courseTeamMemberOrAutomationKeyMiddleware` | 2 | Idem, variante clé d'automatisation |
| `courseMemberOrAutomationKeyMiddleware` | 5 | 3 basculent en équipe, 2 restent en lecture |
| `courseMemberMiddleware` | 49 | 12 basculent en équipe, 37 restent |

Le remède existe déjà dans le dépôt : `apps/api/src/middlewares/course-team-member-or-automation-key.ts`. Pour l'essentiel, la réparation est un remplacement de garde, pas une invention.

## Le modèle : une matrice, pas une liste de gardes

Réparer quinze routes une par une donnerait quinze corrections justes et **aucune garantie** : la seizième, écrite le mois prochain, réintroduirait le défaut. L'audit vaut mieux que cela — il montre que les deux défauts ne sont pas quinze accidents mais **une seule case manquante**, deux fois.

### Le sujet n'est pas un rôle, c'est un couple

Un rôle d'organisation ne dit rien du droit sur *ce* cours-ci. Le sujet réel est le couple **(rôle dans l'organisation, relation au cours)**. Cinq états couvrent tout le monde :

| État | Ce que c'est |
| --- | --- |
| `team` | `groupmember` ADMIN ou TUTOR du groupe du cours — le professeur |
| `orgAdmin` | `organizationmember` ADMIN, **sans** ligne d'équipe sur ce cours |
| `student` | `groupmember` STUDENT — l'élève inscrit |
| `staff` | `organizationmember` STAFF — la scolarité |
| `stranger` | rien de tout cela |

La clé d'automatisation est un sixième sujet, sur un axe orthogonal : ses portées disent ses droits, et l'appartenance à l'organisation du cours les borne.

### Quatre classes de ressource, deux verbes

| Classe | Ce qu'elle contient |
| --- | --- |
| **C** — contenu | cours, sections, leçons, exercices, traductions, ressources, annonces du fil |
| **A** — administration | l'équipe du cours, les invitations |
| **P** — production propre | ce que l'élève produit : remise, commentaire, réaction, progression, complétion |
| **D** — données par élève | notes, carnet, remises, dossier de conformité, statistiques d'un apprenant |

### La matrice d'accès

Toute la décision tient ici. Chaque case est un fait, pas une préférence.

| Sujet | C lire | C écrire | A lire | A écrire | P (les siennes) | D — portée |
| --- | :---: | :---: | :---: | :---: | :---: | --- |
| `team` | ✓ | ✓ | ✓ | ✓ | ✓ | **toutes** |
| `orgAdmin` | ✓ | ✗ | ✓ | ✓ | — | **toutes** |
| `student` | ✓ | ✗ | ✗ | ✗ | ✓ | **les siennes** |
| `staff` | ✗ | ✗ | ✗ | ✗ | ✗ | aucune |
| `stranger` | ✗ | ✗ | ✗ | ✗ | ✗ | aucune |

Trois lectures de cette table, qui sont les trois décisions déjà prises :

- la ligne `orgAdmin` a **✓ partout en lecture et ✗ en écriture de contenu** — c'est la décision 3, et sa seule écriture est `A`, par où passe la transmission d'un cours ;
- la colonne **D n'est pas un droit mais une portée** : personne n'est refusé, chacun reçoit un ensemble différent. C'est ce que le carnet de notes ignore aujourd'hui ;
- la ligne `staff` est vide, et le restera : les invariants 1 et 2 du plan scolarité en dépendent.

### Ce que le code sait composer, et ce qui lui manque

Le dépôt n'a que **deux compositions** :

| Prédicat | Lignes couvertes |
| --- | --- |
| `isUserCourseMemberOrOrgAdmin` | `team` ∨ `orgAdmin` ∨ `student` |
| `isCourseTeamMemberOrOrgAdmin` | `team` ∨ `orgAdmin` |

Il en faut **quatre**. Manquent :

- **`team` seul** — la porte d'écriture de contenu. Son absence est le défaut 1, quinze fois.
- **la portée de D** — `toutes` ou `les siennes` selon le sujet. Son absence est le défaut 2.

Tout le lot A tient dans l'ajout de ces deux-là. Aucun autre concept n'est nécessaire, et c'est la meilleure preuve que le modèle est le bon.

### La matrice de transition

Garde actuelle en ligne, porte cible en colonne, en nombre de montages. La diagonale ne coûte rien ; les cases hors diagonale sont exactement le travail.

| Garde actuelle | → R (lire) | → W (écrire) | → A (administrer) | → D (portée) | → auteur |
| --- | :---: | :---: | :---: | :---: | :---: |
| `courseMemberMiddleware` (49) | 25 | **12** | 0 | **2** | **2** |
| `courseMemberOrAutomationKey` (5) | 2 | **3** | 0 | 0 | 0 |
| `courseTeamMemberMiddleware` (34) | **3** | 27 | 4 | 0 | 0 |
| `courseTeamMemberOrAutomationKey` (2) | 0 | 2 | 0 | 0 | 0 |

Les 8 montages de production propre (`P`) restent sous `courseMemberMiddleware` et n'apparaissent pas comme un mouvement : la garde est déjà la bonne, c'est le service qui lie la ligne à son auteur.

**19 mouvements sur 90 montages.** Le reste est déjà juste, et le dire compte autant : un lot qui touche à tout serait un lot qu'on ne peut pas relire.

### Le fait technique qui rend tout cela gratuit

`isCourseTeamMemberOrOrgAdmin` (`packages/db/src/queries/group/group.ts:194`) **sélectionne déjà les deux faits** — `groupmember.id` et `organizationmember.id` — puis les écrase en un booléen par un `or`. L'information dont le modèle a besoin est calculée à chaque appel, puis jetée.

La rendre au lieu de la jeter ne coûte **aucune requête de plus**. C'est la voie la moins chère pour appliquer la matrice entière, et elle explique pourquoi ce lot est un travail de classement, pas de plomberie.

### Le plafond et la clé

Le harnais de capacités livré au lot 1 de la scolarité (`packages/utils/src/constants/capabilities.ts`) porte déjà `COURSE_CONTENT_WRITE`, accordée à ADMIN et TUTOR **au niveau de l'organisation**. Il ne faut ni le supprimer ni le contredire : il faut le composer.

**Le rôle d'organisation est un plafond, la relation au cours est la clé — il faut les deux.**

```
peutÉcrireLeContenu = hasCapability(rôleOrg, COURSE_CONTENT_WRITE) ET estMembreDÉquipe
```

Cette conjonction donne gratuitement trois propriétés qu'aucune liste de gardes ne garantirait :

- un **STAFF ajouté par erreur** à l'équipe d'un cours n'écrit toujours rien — son plafond est nul ;
- un **ADMIN d'organisation** ne devient auteur qu'en se donnant une ligne d'équipe, geste tracé (décision 3) ;
- un **rôle futur** coûte une ligne dans la table des capacités, pas un audit des 90 montages. C'est exactement le motif pour lequel le harnais a été écrit.

Le dashboard garde le plafond dans `canWriteCourseContent` (`store/org.ts:97`) et reçoit la clé par `viewer.canEdit` (§ A.8). Les deux moitiés, des deux côtés.

---

## Lot A — Les droits sur un cours

**Le geste.** Un professeur travaille dans ses cours. Un administrateur regarde ceux des autres, désigne qui les tient, et n'y écrit pas. Un élève ne modifie rien.

**L'écran.** Un ADMIN non membre de l'équipe ouvre un cours et voit **tout ce qu'il contient** : les leçons, les exercices, les copies rendues, les notes, les appréciations. Son droit de consultation porte sur l'intégralité du site et **ce lot n'y touche pas**. Ce qui disparaît, ce sont les commandes d'écriture : aucun bouton d'ajout, aucune poubelle, aucun champ modifiable — pas grisés, **absents**. Une commande lui reste, dans l'onglet des personnes : désigner l'équipe.

**Le lot A ne retire que l'écriture.** Toute étape qui restreindrait une lecture est hors mandat : si l'audit en fait apparaître une, la signaler, ne pas la prendre.

### A.1 L'audit — fait le 3 septembre 2026

**Terminé. Le résultat est en § Annexe A**, et les deux défauts qu'il a mis au jour sont décrits ci-dessus. Les 90 montages des quatre gardes de cours et les six appels directs à `isCourseTeamMemberOrOrgAdmin` (`services/submission/submission.ts:357`, `services/exercise/video-recording.ts:188`, `services/agent/run-state.ts:53`, `routes/course/course.ts:87`, `routes/course/exercise.ts:246`, `middlewares/newsfeed-comment-author-or-team.ts:60`) y sont classés.

Règle de classement appliquée : **écriture** dès que la route modifie ou supprime quoi que ce soit du cours ou de son contenu ; **lecture** pour tout le reste, y compris les listes de personnes et les exports ; **acte propre de l'élève** pour ce qu'il produit lui-même — une remise, un commentaire, une réaction, sa progression. Un cas ambigu est classé écriture.

Le commit de cette étape porte l'annexe et rien d'autre : aucune ligne de code ne bouge avant qu'elle soit relue.

### A.2 Un résolveur, au lieu de trois prédicats

`packages/db/src/queries/group/group.ts` — `getCourseAccess(courseId, profileId)` rend le couple au lieu du booléen :

```ts
{ isTeamMember: boolean; isOrgAdmin: boolean; isMember: boolean; orgRoleId: number | null }
```

C'est **la même requête** qu'aujourd'hui : elle sélectionne déjà `groupmember.id` et `organizationmember.id`. Seul le `or` final disparaît, et le `where` s'élargit pour ne plus exclure les lignes qui n'ont qu'un des deux.

Les trois prédicats existants **restent, en enveloppes d'une ligne** au-dessus du résolveur : `isUserCourseMemberOrOrgAdmin`, `isCourseTeamMemberOrOrgAdmin`, et le nouveau `isCourseTeamMember`. Aucun des 90 sites n'est obligé de changer d'un coup, et aucun ne fait de requête de plus. Réexporter depuis le barrel `queries/group/index.ts`.

### A.3 Les portes, nommées par ce qu'elles gardent

Fichier neuf `apps/api/src/middlewares/course-gate.ts` — une fabrique, trois portes, sur le modèle exact de `orgCapabilityMiddleware` (lot 1 scolarité) :

| Porte | Passe | Classe |
| --- | --- | --- |
| `courseGate('read')` | `team` ∨ `orgAdmin` ∨ `student` | C lire, A lire |
| `courseGate('write')` | `hasCapability(orgRoleId, COURSE_CONTENT_WRITE)` **et** `isTeamMember` | C écrire |
| `courseGate('administer')` | `team` ∨ `orgAdmin` | A écrire |

La porte pose l'accès résolu dans le contexte (`c.set('courseAccess', …)`), pour que le handler et le service ne le redemandent pas. C'est ce qui rend l'étape A.5 possible sans requête supplémentaire.

`courseTeamMemberMiddleware` devient une enveloppe de `courseGate('write')` et garde son nom : 34 montages le citent, et il dira enfin ce qu'il fait. La variante à clé d'automatisation suit, en s'appuyant sur `course-team-member-or-automation-key.ts` qui existe déjà.

### A.4 Les quinze écritures reprennent leur garde — défaut 1

Les douze montages de `courseMemberMiddleware` et les trois de `courseMemberOrAutomationKeyMiddleware` listés en Annexe A passent en `courseGate('write')` : `section.ts` en entier, les quatre écritures de `lesson.ts`, les deux de `lesson-language.ts`, les quatre d'`exercise.ts`.

Le contrôle conditionnel de `exercise.ts:239` — celui qui ne s'applique que si `isUnlocked` est présent — **disparaît** : il devient redondant, et le laisser laisserait croire que la garde générale ne suffit pas.

**Commit à part, en tête du lot**, avec un message qui dit ce qui était ouvert et à qui. C'est un correctif de sécurité, pas une étape de refonte ; il ne doit pas se fondre dans le reste.

### A.5 La portée remplace la porte — défaut 2

Le carnet ne se répare pas par une garde : passer la route en équipe priverait l'élève de ses propres notes, la laisser ainsi lui donne celles des autres. **La classe D n'a pas de porte, elle a une portée.**

`courseDataScope(access) → 'all' | 'own'` — `all` pour `team` et `orgAdmin`, `own` pour `student`. Une fonction pure, à côté de la fabrique de portes, et la seule chose que les services de la classe D ont à consulter.

Puis, service par service : `getGradebook` et `getMarks` (`routes/course/mark.ts:9,18`) reçoivent la portée et le `profileId`, et rendent le carnet entier ou la seule ligne du demandeur. La route garde sa porte de lecture ; **c'est la réponse qui change, pas l'accès**.

Le motif existe déjà et fait autorité : `listExerciseSubmissionsOverview` (`services/submission/submission.ts:349`) fait exactement cela pour les remises. L'écrire une fois comme fonction nommée, puis en faire dépendre les deux, vaut mieux que de le refaire à la main — c'est ce qui permettra de traiter `compliance.ts:40` de la même façon s'il fuit lui aussi.

### A.6 Le reste des montages

Appliquer la matrice de transition, fichier par fichier : 3 montages de `courseTeamMemberMiddleware` passent en lecture (`course.ts:475`, `people.ts:29`, `people.ts:157`), 4 en `administer` (`people.ts:51,80,109,130`), 2 en garde « auteur ou équipe » (`lesson.ts:256,274`, motif déjà écrit dans `routes/community/middlewares/comment-author-or-team.ts`).

Aucune route ne change de forme, de validation ni de réponse — **seule la porte change**. Si une route semble exiger autre chose, s'arrêter : c'est que la case de la matrice était fausse, et une case fausse se corrige dans le tableau avant de se corriger dans le code.

Les quatre écritures de `people.ts` sont la seule écriture qu'un ADMIN non membre conserve. C'est délibéré : c'est par elles qu'il transmet un cours dont le tuteur est parti.

### A.7 Les appels hors middleware

Les six sites listés en A.1. Deux méritent une attention particulière, et pour des raisons opposées :

- `services/submission/submission.ts:357` — **à ne pas durcir.** C'est une lecture de copies, et un ADMIN d'organisation y a droit. Le prédicat permissif reste ; le commit doit le dire, sinon la prochaine relecture le « corrigera » par symétrie avec les autres sites.
- `services/agent/run-state.ts:53` — l'agent d'écriture de cours. Il écrit du contenu : prédicat strict.

### A.8 Ce que l'écran doit savoir

Aujourd'hui le dashboard décide d'afficher les commandes d'édition sur `isOrgStudent` / `isStudentExperience` (`content-list.svelte:47`, `course-header.svelte:31`) : un ADMIN non membre voit donc toutes les commandes, et recevrait désormais des 403.

**L'écran a besoin d'un fait que l'API ne dit pas encore.** La charge utile du cours gagne un objet `viewer` portant `canEdit` (membre d'équipe du cours) — calculé par le service, jamais déduit côté client d'un rôle d'organisation. Les surfaces d'édition se branchent sur `viewer.canEdit`, pas sur « n'est pas un élève ».

C'est l'exemple type de la méthode : la donnée n'existe que parce qu'un écran en a besoin, et elle a la forme que cet écran réclame — un booléen, pas un rôle à réinterpréter.

### A.9 La matrice, rendue exécutable

`apps/api/src/__tests__/course-access-matrix.test.ts` — **le tableau du § Le modèle, recopié en données**, puis parcouru. Cinq sujets × quatre classes × deux verbes : vingt-huit cases, aucune rédigée à la main.

```ts
const MATRICE = [
  { sujet: 'team',      C: ['lire', 'écrire'], A: ['lire', 'écrire'], P: true,  D: 'all' },
  { sujet: 'orgAdmin',  C: ['lire'],           A: ['lire', 'écrire'], P: false, D: 'all' },
  { sujet: 'student',   C: ['lire'],           A: [],                 P: true,  D: 'own' },
  { sujet: 'staff',     C: [],                 A: [],                 P: false, D: null  },
  { sujet: 'stranger',  C: [],                 A: [],                 P: false, D: null  }
] as const;
```

Le test appelle les portes et `courseDataScope` sur chaque case et compare. Changer un droit devient **une ligne de tableau à modifier** ; un droit changé par accident fait tomber une case nommée, pas un test au nom vague.

S'y ajoutent les trois vérifications que la matrice seule ne couvre pas :

- la **conjonction** : un STAFF porteur d'une ligne d'équipe n'écrit toujours pas — le plafond l'emporte sur la clé ;
- la **non-régression de lecture** : un ADMIN non membre obtient toujours le contenu, les remises et le carnet entier. C'est le test qui garde le lot dans son mandat ;
- le **`null`** : `getCourseAccess` pour un profil sans aucune ligne rend trois faux, et jamais une exception.

### A.10 Le test structurel — pour que le défaut ne revienne pas

C'est l'étape qui distingue une réparation d'une correction. `apps/api/src/__tests__/course-route-guards.test.ts` **lit les fichiers de `routes/course/`**, en extrait chaque montage `(méthode, chemin, garde)`, et le compare à une table de classement versionnée — l'Annexe A, transcrite en données.

Trois règles suffisent :

1. tout montage `POST`, `PUT`, `PATCH` ou `DELETE` d'une route de cours doit porter une porte d'écriture ou d'administration, **sauf** s'il figure dans la liste explicite des productions propres (`P`) ;
2. tout montage doit exister dans la table — une route neuve fait échouer le test tant que personne ne l'a classée ;
3. aucune route ne cite `courseMemberMiddleware` en écriture hors de cette liste.

Une route ajoutée le mois prochain sans réfléchir à sa classe fera **échouer la construction**, avec un message qui nomme la route et demande sa case. C'est la seule façon d'empêcher le défaut 1 de se reformer : quinze corrections ponctuelles ne protègent que quinze routes, une règle structurelle protège celles qui n'existent pas encore.

Le test est volontairement syntaxique — une lecture de fichiers, pas une analyse de types. Il peut donc être écrit et compris en une demi-heure, et c'est ce qui le rendra maintenu.

### Point d'arrêt A

Dans l'application déployée, avec trois comptes : le TUTOR du cours, un ADMIN non membre, un élève inscrit.

1. L'ADMIN ouvre le cours : contenu visible, copies et notes visibles, **aucune commande d'édition**.
2. L'ADMIN désigne un nouveau tuteur dans l'onglet des personnes : autorisé, et c'est le geste de transmission.
3. À l'API directement, avec la session de l'élève : `DELETE /course/:courseId/exercise/:exerciseId` et `DELETE /course/:courseId/lesson/:lessonId` doivent répondre **403**. Avant ce lot, les deux réussissaient — le vérifier **avant** de corriger, pour savoir ce qu'on a réparé.
4. Toujours en élève : `GET /course/:courseId/mark/gradebook` ne rend que sa ligne. En TUTOR, le carnet entier.
5. Le TUTOR travaille normalement : rien de son parcours ne doit avoir changé.

---

## Lot B — Le devoir libre

**Le geste.** « Je donne un DM pour lundi. Je déposerai l'énoncé, ils rendront un PDF, j'en corrigerai une partie. » Trois moments, aucun questionnaire.

### B.0 Les trois écrans, avant toute table

**Créer.** Dans le modal d'ajout de contenu, à côté de « Leçon » et « Quizz », une entrée **« Devoir libre »**. Son formulaire : un titre, un **énoncé** (un fichier déposé, ou du markdown), une **échéance**, et une case **« refuser les remises après l'échéance »**, décochée. Rien d'autre. Aucun éditeur de questions, aucune notion de tentative ni de seuil.

**Suivre, côté professeur.** L'énoncé en tête, puis la liste des élèves : qui a déposé, quand, le fichier. Quand il choisit de corriger, **trois champs et pas un de plus** — une note sur 20, une appréciation globale, et le dépôt de la **copie annotée** en retour. **Aucun compteur de copies en attente, aucune relance, aucun badge.** Un bouton discret par élève : « prolonger ».

**Rendre, côté élève.** Le document, un dépôt de fichier, l'état de sa remise (« rendu le 12 octobre »), et si l'échéance est passée et la fermeture active, un message qui dit que le dépôt est clos — pas un formulaire qui échoue à l'envoi. Quand la copie a été corrigée : la note, l'appréciation, et **sa copie annotée à télécharger**.

**Ce que l'API doit rendre**, et rien de plus : pour le professeur, une liste de lignes `{ élève, remise ou null, fichier déposé, note, appréciation, copie annotée, prolongation }` ; pour l'élève, `{ énoncé, échéance, fermé ou non, ma remise, ma note, mon appréciation, ma copie annotée }`. Ces deux formes commandent les routes ci-dessous — et rien dans ces routes ne rend une liste de questions.

### B.1 `exercise.kind`

`packages/db/src/schema.ts` — un `pgEnum('EXERCISE_KIND', ['quiz', 'homework'])`, colonne `kind` non nulle, **défaut `quiz`**. Migration générée (`pnpm --filter @cio/db db generate`), sans remplissage : le défaut est vrai pour toutes les lignes existantes.

### B.2 La fermeture et l'exception

Sur `exercise` : `enforce_due_by`, booléen non nul, **défaut faux**. La fermeture est une option, jamais un comportement imposé (décision 2 du cadrage).

Table neuve **`exercise_extension`** : `exercise_id` (FK, cascade), `profile_id` (FK profil), `extended_until` (horodatage), `granted_by_profile_id`, `granted_at`. Unicité sur (`exercise_id`, `profile_id`) — réaccorder une prolongation la remplace, elle ne s'empile pas.

Pas de `group_member_id` : le registre désigne déjà les élèves par `profile_id` et l'invariant 5 du plan scolarité interdit de fabriquer des appartenances. Une remise, elle, garde son `submitted_by` existant.

### B.3 La garde de fermeture, dans le service

`apps/api/src/services/submission/submission.ts`, dans `createSubmissionService` (ligne 553), à côté du contrôle de tentative unique qui s'y trouve déjà :

- si `enforce_due_by` est faux → rien, comportement actuel ;
- sinon, échéance effective = `exercise_extension.extended_until` de cet élève s'il en a une, sinon `exercise.due_by` ;
- si l'instant du dépôt la dépasse → `AppError` en 403, code dédié, message qui dit que le dépôt est clos.

**Jamais seulement à l'écran** : une fermeture qui n'existe que dans l'interface n'est pas une fermeture. Et `isSubmissionEarly` (ligne 432) **ne change pas** : étiqueter « à l'heure / en retard » reste utile quand la fermeture est désactivée.

### B.4 La route de création

`POST /course/:courseId/homework`, garde d'équipe (lot A), validation `ZCreateHomework` dans `packages/utils/src/validation/exercise/`. En une transaction : l'`exercise` (`kind = 'homework'`, `due_by`, `enforce_due_by`, `allow_multiple_attempts = false`), sa question `FILE_UPLOAD` unique **avec `points = 20`**, et l'énoncé.

Les `points` de cette question ne sont pas un réglage : ils portent le barème du carnet, qui calcule le maximum d'un exercice en sommant les points de ses questions (`services/submission/submission.ts:981`). À 20, une ligne de devoir libre se lit sur 20 comme partout ailleurs. Aucun écran ne les expose.

L'énoncé réutilise l'existant, sans rien inventer : un fichier passe par la chaîne d'envoi présigné (`routes/course/presign.ts`) et `asset` / `asset_usage` ; un énoncé rédigé passe par `lesson_resource` — le socle markdown avec MathJax décrit dans le cadrage. Aucun nouveau stockage de document.

### B.5 Le stepper de création

`apps/dashboard/src/lib/features/course/components/content/` — `CONTENT_OPTIONS` gagne une entrée, et un `homework-create-stepper.svelte` rejoint les trois existants. L'entrée « Exercice » devient **« Quizz »** dans la copie.

L'entrée « Devoir libre » est **masquée dans les mêmes conditions que le type de question `FILE_UPLOAD`** (`$isFreePlan` et `PREMIUM_QUESTION_TYPE_KEYS`, voir `question-type-select.svelte:49`) — arbitrage 5.

### B.6 L'écran du professeur, et le retour annoté

Une vue dédiée quand `kind === 'homework'` : l'énoncé, la liste des dépôts, la correction en trois champs. Réutiliser les composants de `features/course/components/exercise/submissions/` pour la liste ; **ne pas** réutiliser la correction par réponse (arbitrage 6).

**Ce que cet écran réclame en base**, et qui n'existe pas : une colonne `feedback_file` en jsonb sur `submission` — `{ fileKey, fileName, mimeType, size }`, nullable, un seul fichier remplacé s'il est redéposé. `submission.feedback` (l'appréciation) et `submission.total` (la note) existent déjà.

**Le chemin du fichier est celui du dépôt de l'élève**, dans l'autre sens (arbitrage 7) : envoi par `POST /presign/document/upload`, puis la route de correction enregistre les métadonnées ; à la lecture, `generateDocumentDownloadPresignedUrls` produit l'URL comme elle le fait déjà pour les réponses `FILE_UPLOAD` (`services/submission/submission.ts:176`). Aucune nouvelle chaîne de stockage, aucun `asset_usages`.

**La note est sur 20, bornée en validation.** `0..20` dans le schéma Zod de la correction — le service n'a rien à lire pour la vérifier. La constante est **locale à la validation d'exercice** : ne pas importer `MAX_ASSESSMENT_VALUE` depuis `packages/utils/src/validation/assessment/`, qui appartient au registre. Les deux valent 20 aujourd'hui et n'ont aucune raison d'être liées demain ; les brancher l'une sur l'autre ferait dépendre l'axe numérique du registre, ce que la doctrine interdit.

### B.7 L'écran de l'élève

`apps/dashboard/src/routes/(app)/courses/[id]/exercises/[exerciseId]/` — si `kind === 'homework'`, rendre la vue devoir libre au lieu du questionnaire. L'élève ne doit voir aucune trace de « question 1 sur 1 » (invariant 9 du cadrage).

L'état fermé se calcule côté serveur et arrive dans la charge utile : l'écran affiche un message, il ne devine pas.

Quand la copie est corrigée, l'écran ajoute la note, l'appréciation et **le téléchargement de la copie annotée**. Tant qu'elle ne l'est pas, il n'affiche **rien** à cet endroit — ni « en attente de correction », ni « non corrigé » : une remise jamais corrigée est un état terminal normal (décision 1 du cadrage), et l'annoncer comme une attente ferait peser sur le professeur une promesse qu'il n'a pas faite.

### B.8 La prolongation

`POST /course/:courseId/exercise/:exerciseId/extension`, garde d'équipe, corps `{ profileId, extendedUntil }`. Un acte explicite, tracé, sur un élève et un seul. `DELETE` de la même route pour la retirer.

### B.9 Le carnet de notes

`apps/api/src/services/mark/` remonte `kind` sur chaque ligne, et la page des notes affiche l'étiquette avec un filtre. Rien d'autre à faire : un devoir libre est un `exercise`, il y entre seul.

Rappeler dans le commit ce que le cadrage a déjà accepté : ces notes n'ont **aucune autorité** et n'entrent ni au registre, ni au bulletin.

### B.10 Les tests

- Une remise après échéance passe quand `enforce_due_by` est faux, échoue en 403 quand il est vrai.
- La même remise passe si l'élève a une prolongation qui couvre l'instant du dépôt, échoue si elle est expirée.
- Une prolongation accordée à un élève ne prolonge personne d'autre.
- Un exercice créé sans `kind` vaut `quiz`.
- Une note hors de `0..20` est refusée en validation, côté client comme côté serveur.
- Le retour annoté déposé sur une remise n'apparaît que sur celle-là, et l'élève concerné le télécharge par une URL présignée.
- **Un autre élève n'obtient ni le dépôt, ni le retour annoté** — invariant 10, éprouvé sur la route et pas seulement sur l'écran.

### Point d'arrêt B

Dans l'application : créer un devoir libre avec fermeture, déposer une copie en élève, dépasser l'échéance et vérifier le refus **et son message**, accorder une prolongation à un seul élève, redéposer. Corriger une copie sur deux et vérifier qu'aucune surface ne réclame les autres. Ouvrir le carnet : les deux natures se lisent mêlées, chacune étiquetée.

Puis le cycle complet de correction : noter une copie sur 20, écrire une appréciation, **redéposer la copie annotée**, et la retrouver côté élève.

Puis la confidentialité, avec deux comptes élèves dans le même cours : chacun ne doit voir que sa copie et son retour, à l'écran **et** à l'API.

Et le contrôle qui compte pour la doctrine : un professeur doit pouvoir créer un devoir libre, le corriger et le rendre annoté **sans rencontrer une seule fois le mot « question »**.

---

## Lot C — Le classeur de la classe

Dépend des lots 4 et 4bis de la scolarité (`cohort.niveau`, `class_teacher`). **Ce lot sera re-spécifié en étapes numérotées quand ces deux-là seront livrés** (arbitrage 8). Ce que ce plan fixe dès maintenant, et qui ne se rediscutera pas :

- **Le geste** : publier un document ou un lien pour une ou plusieurs classes, en une fois. Le corrigé d'un DS commun atteint toutes les MPSI d'un seul geste.
- **La forme** : une table `class_material` (`title`, `kind` valant `file` ou `link`, `position`, la référence au fichier ou l'URL) et une table de liaison `class_material_cohort` — **jamais** une colonne `cohort_id` unique.
- **Le sélecteur** : multiple, avec un raccourci « toutes les MPSI » qui est un **filtre sur `cohort.niveau` résolu à l'instant du choix**. Ce sont les classes qui sont enregistrées, jamais le filtre.
- **Les invariants** : `class_material` ne joint jamais `assessment` ; les évaluations ne se partagent pas, même quand le support est partagé.

## Lot D — L'embarquement

- **Le geste** : coller une URL dans un cours ou un classeur et obtenir quelque chose d'utilisable.
- **La règle** : carte-lien par défaut — titre, domaine, ouverture dans un onglet — et cadre **uniquement** pour une liste d'hôtes connus qui l'autorisent : YouTube, Google Docs / Slides / Drive, Desmos, GeoGebra, Vimeo. Étendre le motif de `prd/embed-link-platforms.md`, ne pas inventer un second mécanisme.
- **La CSP** : `apps/dashboard/svelte.config.js` et `apps/dashboard/src/lib/utils/csp-domains.js` portent les directives ; `frame-src` doit lister ces hôtes. Une directive absente ne produit pas d'erreur lisible, elle produit un blanc — c'est le piège déjà rencontré sur les envois présignés.
- **L'invariant** : un hôte hors liste **dégrade en lien**, jamais en cadre vide.

## Lot E — Le markdown généralisé

Plan à part. Le socle existe (`lesson_resource`, `exam_paper_resource`) ; il s'agit de l'étendre à un troisième porteur, pas de construire une chaîne.

---

## Lot F — L'écran suit la matrice, rôle par rôle

**Ouvert le 3 septembre 2026**, après une visite du site avec plusieurs comptes. Le lot A a fermé les routes ; il n'a pas assaini les surfaces. Un rôle continue donc de se voir proposer des commandes que l'API refuse, et de ne pas se voir proposer celles qui sont les siennes.

**La méthode : un rôle à la fois, et l'inventaire avant la correction.** Corriger au fur et à mesure des découvertes produirait des correctifs justes et aucune garantie — c'est le même raisonnement qu'au lot A. Chaque passe part donc de la barre latérale complète, entrée par entrée, avec en face la garde de la route qui sert la page.

**Ce que ce lot ne fait pas.** Il ne construit rien de neuf et n'ouvre aucune route qui n'existe pas. Une entrée manquante parce que la fonctionnalité n'est pas écrite — l'emploi du temps, l'appel par séance — n'est pas un défaut d'écran : c'est du travail non fait, et il reste aux lots 5 et 6 de la scolarité.

### F.1 STAFF — livré le 3 septembre 2026

**Le geste.** La scolarité inscrit les élèves de l'établissement, tient le registre et les moyennes. Elle n'entre dans aucun cours, ne compose aucune équipe, et ne règle pas l'organisation.

**Ce que la visite a trouvé**, et qui était vrai des trois côtés à la fois :

| Entrée | Avant | Après |
| --- | --- | --- |
| Cours | visible — `/organization/courses` est en `orgMember` | cachée : la matrice donne `staff` ✗ partout sur un cours |
| Médias | visible | cachée : la médiathèque porte le matériel de l'équipe |
| People (audience) | **cachée**, parce qu'elle répondait 403 depuis le 2 septembre | visible, et elle fonctionne |
| Réglages → Organisation, Équipe, Page d'accueil, Authentification | visibles, et toutes servies par des routes `orgAdmin` | cachées hors ADMIN |
| Cohortes | visible | **cachée** — voir la correction du 3 septembre au soir, ci-dessous |
| Communauté, Tableau de bord, Statistiques | visibles | inchangées — c'est son établissement |

**La décision de fond : deux droits, pas un.** Ouvrir l'audience au STAFF sans ouvrir les cours avec elle demandait de séparer ce que `orgTeamMemberMiddleware` tenait ensemble. Deux capacités neuves, dans le harnais du lot 1 de la scolarité :

- **`AUDIENCE_MANAGE`** — lire les élèves de l'organisation et en inviter. ADMIN, TUTOR **et STAFF**.
- **`COURSE_ENROLL`** — mettre un élève dans un cours qu'on a choisi soi-même. ADMIN et TUTOR seulement.

La ligne qui les sépare est celle du métier : **la scolarité inscrit un élève dans une classe, et la classe porte ses cours.** Elle n'atteint jamais un cours de son propre chef. C'est pourquoi l'affectation aux cohortes reste ouverte au STAFF sur l'écran d'invitation, et l'affectation aux cours en disparaît.

**L'écran d'invitation d'élève n'était pas à construire.** `/audience/import` existe — émails, cours, cohortes, envoi du courriel — servi par `POST /organization/audience/import`. Il était simplement fermé. La passe l'ouvre et lui retire sa section « cours » pour qui n'a pas `COURSE_ENROLL` ; **la route refuse les identifiants de cours** plutôt que de les ignorer en silence.

**Ce qui a été assaini, et où :**

- `packages/utils/src/constants/capabilities.ts` — les deux capacités et leurs titulaires.
- `apps/api/src/routes/organization/organization.ts` — les quatre routes d'audience passent en `orgCapabilityMiddleware(AUDIENCE_MANAGE)`, `assign-courses` en `COURSE_ENROLL`, et `import` refuse un choix de cours sans cette capacité.
- `apps/dashboard/src/lib/utils/store/org.ts` — `canManageAudience` et `canEnrollInCourses`, sur le modèle des dérivés de la scolarité.
- `org-navigation.ts` — les prédicats de rôle se regroupent en un **`NavViewer`** nommé, et un seul `isVisibleToViewer` sert les deux constructeurs. Ils avaient déjà divergé : le fil d'Ariane filtrait les sous-entrées sur la clé d'IA, la barre latérale non.
- `teams.svelte` — le formulaire d'invitation d'équipe n'apparaît qu'à un ADMIN. **Absent, pas grisé**, comme au lot A.
- `audience-table.svelte` — le nom d'un élève cesse d'être un lien pour qui ne peut pas lire ses statistiques de cours, au lieu de mener à une redirection muette.

**Ce que la passe n'a pas pris.** La suppression d'un élève de l'organisation (`DELETE /organization/audience/:memberId`) reste `orgAdmin`. C'est un geste destructeur, et rien dans la visite ne demandait de l'ouvrir ; à rediscuter avec le lot 4 de la scolarité, où l'élève entre dans une classe.

**Ce qui manque encore au STAFF, et qui n'est pas un défaut d'écran** : l'emploi du temps et l'appel par séance — la vraie nouveauté de son métier. Ni schéma, ni API, ni écran. `apps/api/src/routes/course/attendance.ts` ne les couvre pas : c'est l'assiduité de la leçon, la commodité du LMS, montée sur `courseMemberMiddleware` et sans autorité. Ce sont les lots 5 et 6 de `prd/scolarite/classes-seances-assiduite.md`, et ils dépendent du lot 4.

### F.1 corrigé — les cohortes ne sont pas ses classes

**Le 3 septembre 2026 au soir**, une visite en compte STAFF a démenti la ligne « Cohortes : inchangée, ce sont ses classes ». Elle ne l'était pas :

- `GET /cohort` est en `orgMember`, donc **la liste s'affichait** ;
- `GET /cohort/:cohortId` est en `cohortMember` ∨ `orgAdmin`, donc **aucune cohorte ne s'ouvrait** — et comme le shell de cohorte avale ses erreurs, le refus se présentait en **spinner sans fin**, pas en refus ;
- `POST /cohort` est en `orgTeamMember`, donc le bouton « Nouvelle cohorte », offert deux fois, **répondait 403**.

**La correction proposée d'abord était fausse, et c'est elle qui vaut d'être écrite.** Ouvrir les cohortes au STAFF par une capacité (`COHORT_MANAGE` / `COHORT_REGISTRY`) a été commencé, puis défait. La raison : **une cohorte n'est pas une classe.** Une classe est une cohorte **qui porte un `niveau`** (`prd/scolarite/classes-seances-assiduite.md` § Le corollaire), et un centre a aussi des cohortes qui n'en sont pas — le produit s'en sert pour des groupes de certification. La capacité écrite aujourd'hui aurait donné au STAFF **toutes** les cohortes, y compris celles-là : le mauvais droit, et à moitié repris au lot 4.

**La colonne qui distingue une classe d'un groupe n'existe pas encore.** Le droit du STAFF sur ses classes n'est donc pas écrivable, et le lot F n'ouvre aucune route. Retenu :

| Entrée | Après |
| --- | --- |
| Cohortes | **cachée hors ADMIN/TUTOR**, comme Cours et Médias |
| « Nouvelle cohorte » | absent hors ADMIN/TUTOR, y compris pour qui atteint l'URL |
| Le détail d'une cohorte refusée | **dit qu'il est refusé** au lieu de tourner indéfiniment — un défaut qui touchait tout non-membre, pas seulement le STAFF |
| People — la case à cocher | absente quand aucune action groupée n'est ouverte au rôle : l'affectation aux cours est la seule, et le STAFF ne l'a pas |

**Ce que le lot 4 de la scolarité devra faire**, et qui ne se rediscutera pas ici : l'écran **Classes** (déjà prévu, « une vue de cohortes filtrée et renommée ») devient l'objet du STAFF, et son droit s'écrit sur **les cohortes avec un niveau** — jamais sur les cohortes en général. Ses cours (`cohort_course`), son fil d'annonces et ses objectifs restent à l'équipe ; l'inscription passe par la classe, et la classe porte ses cours.

**L'égalité classe = cohorte a été réexaminée à cette occasion, et confirmée.** Une table `classe` séparée a été envisagée puis écartée pour les deux raisons déjà écrites au plan scolarité (§§ 87 et 108) : elle dupliquerait l'appartenance — `class_student` et `cohort_member` à tenir en accord par une synchronisation, exactement la « seconde appartenance à maintenir » que ce plan refuse — et le seul argument sérieux en sa faveur, `class_teacher` avec sa matière, n'en est pas un : le plan la modélise déjà en table à part, et une table `classe` ne ferait que déplacer sa clé étrangère.

### Point d'arrêt F.1

Avec un compte STAFF, dans l'application déployée :

1. La barre latérale ne propose plus Cours, Médias, ni les quatre réglages d'administration, et propose People.
2. People liste les élèves ; le nom d'un élève n'est pas un lien.
3. « Inviter » ouvre l'écran d'import **sans section « accès aux cours »**, avec la section « accès aux cohortes ».
4. À l'API directement, avec la session du STAFF : `POST /organization/audience/import` avec un `courseIds` non vide doit répondre **403**.
5. `/org/{slug}/settings/teams` atteint par l'URL ne montre aucun formulaire d'invitation.
6. Sur People, **aucune case à cocher** : la sélection n'ouvrait aucune commande.
7. `/org/{slug}/cohorts` atteint par l'URL montre la liste **sans bouton de création**, et l'URL d'une cohorte affiche un **refus explicite**, pas un chargement perpétuel.
8. Avec un compte TUTOR : rien de son parcours n'a changé — People, l'affectation aux cours, les cohortes et leur création comprises.

### F.2 et suivants — à faire

Les autres rôles n'ont pas encore été visités : **TUTOR**, **ADMIN**, **élève**. Même méthode, une passe par rôle.

---

## Annexe A — Le classement des gardes

Établi le 3 septembre 2026, avant toute modification. **É** = écriture (garde d'équipe), **L** = lecture (garde permissive, ADMIN inclus), **M** = acte propre de l'élève (reste au membre), **?** = à trancher pendant le lot.

### Les 12 montages de `courseMemberMiddleware` qui basculent en équipe

| Fichier:ligne | Route | Aujourd'hui | Retenu |
| --- | --- | --- | --- |
| `section.ts:22` | `POST /` | membre | É |
| `section.ts:34` | `POST /promote-ungrouped` | membre | É |
| `section.ts:52` | `PUT /:sectionId` | membre | É |
| `section.ts:71` | `DELETE /:sectionId` | membre | É |
| `section.ts:87` | `POST /reorder` | membre | É |
| `lesson.ts:118` | `POST /reorder` | membre | É |
| `lesson.ts:152` | `POST /` | membre | É |
| `lesson.ts:164` | `PUT /:lessonId` | membre | É |
| `lesson.ts:200` | `DELETE /:lessonId` | membre | É |
| `lesson-language.ts:87` | `POST /` | membre | É |
| `lesson-language.ts:117` | `PUT /:locale` | membre | É |
| `exercise.ts:272` | `DELETE /:exerciseId` | membre | É |

### Les 5 montages de `courseMemberOrAutomationKeyMiddleware`

| Fichier:ligne | Route | Retenu |
| --- | --- | --- |
| `exercise.ts:50` | `GET /` | L |
| `exercise.ts:113` | `GET /:exerciseId` | L |
| `exercise.ts:152` | `POST /` | É (variante clé d'automatisation) |
| `exercise.ts:186` | `POST /from-template` | É (idem) |
| `exercise.ts:227` | `PUT /:exerciseId` | É (idem), et le contrôle conditionnel de `:239` disparaît |

### Les montages de `courseMemberMiddleware` qui ne bougent pas

**Lectures (L)** — `lesson-language.ts:29,50` ; `lesson.ts:58,68,129,211,291,343,409,434` ; `course.ts:257,419,447,497,531,565` ; `newsfeed.ts:37,48,125` ; `exercise.ts:78,359,379,388,398` ; `compliance.ts:40`.

**Actes propres de l'élève (M)** — `lesson.ts:230` (commenter), `lesson.ts:309` (marquer une leçon terminée), `lesson.ts:369` (progression de lecture) ; `newsfeed.ts:95` (réagir), `newsfeed.ts:151` (commenter) ; `exercise.ts:284` (rendre), `exercise.ts:317,338` (déposer un enregistrement vidéo).

**À trancher pendant le lot (?)** — trois cas que l'audit ne tranche pas seul :

- `mark.ts:9` et `mark.ts:18` — le carnet de la classe, **défaut 2**. La garde ne suffit pas : c'est le service qu'il faut filtrer (un élève ne reçoit que ses notes), sur le modèle de `listExerciseSubmissionsOverview`. À traiter en étape dédiée, pas par un simple changement de middleware.
- `lesson.ts:256` et `lesson.ts:274` — modifier ou supprimer un commentaire. Ce doit être « l'auteur ou l'équipe », motif qui existe déjà (`routes/community/middlewares/comment-author-or-team.ts`). Vérifier si le service contrôle l'auteur ; sinon, réutiliser ce motif.
- `compliance.ts:40` — `GET /learners/:profileId` : un membre lit le dossier de conformité **d'un autre**. Même question de confidentialité que le carnet, à vérifier dans le service.

### Les 34 montages de `courseTeamMemberMiddleware`

**Corrigé le 3 septembre 2026, pendant l'étape A.6.** La première rédaction les classait tous en écriture. C'était faux, et la bascule stricte l'a montré aussitôt : un administrateur d'organisation se serait retrouvé incapable d'inviter quelqu'un dans un cours, de traiter une échéance de conformité ou de retirer un cours du catalogue. **Écrire, ici, ne veut pas dire « modifier une ligne » mais « être l'auteur du contenu ».** Tout ce qui écrit sans toucher au contenu — les personnes, les invitations, les notifications, le catalogue — relève de l'administration, où l'ADMIN a sa place.

La règle qui départage, et qui vaut pour toute route future :

> **WRITE** si la route crée, modifie ou supprime **ce que le professeur a écrit** — leçons, sections, exercices, ressources, annonces, contenu, notes des copies.
> **ADMINISTER** si elle écrit **autre chose que du contenu** : des personnes, des invitations, un statut de conformité, une notification, l'existence même du cours.
> **READ** pour toute lecture.

| Fichier | Montages | Classe |
| --- | --- | --- |
| `invite.ts` | les 4 | **A** — inviter et révoquer, c'est gérer des personnes |
| `compliance.ts` | les 4 | **A** — reporter, prolonger ou lever une obligation vise une personne |
| `people.ts:51,80,109,130` | 4 | **A** — dont la transmission d'un cours |
| `course.ts:391` | `DELETE /:courseId` | **A** — retirer un cours du catalogue de l'organisation |
| `lesson.ts:183`, `exercise.ts:91` | 2 | **A** — prévenir les élèves n'est pas publier |
| `people.ts:29,157`, `course.ts:475`, `ai-tutor.ts:18`, `submission.ts:21`, `exercise.ts:102` | 6 | **R** — listes, statistiques, réglages lus, file de correction |
| `lesson.ts:84,102` | ressources de leçon | **W** |
| `course.ts:325`, `course.ts:286` | le cours et sa page d'accueil | **W** |
| `content.ts:45,57` + `content.ts:14` | contenu et réordonnancement | **W** |
| `newsfeed.ts:58,76,114` | les annonces du cours | **W** |
| `ai-tutor.ts:29` | le réglage du tuteur IA | **W** |
| `submission.ts:31,49,61,79` | corriger, annoter, supprimer une copie | **W** — noter est l'acte du professeur, pas de l'administrateur |
| `exercise.ts` (3 à clé) | création et mise à jour | **W** |

Après reclassement : **25 montages en écriture stricte, 15 en administration, 8 en lecture**, plus les deux commentaires de leçon passés en « auteur ou équipe ».

### Les deux commentaires de leçon

`lesson.ts:256,274` étaient sous garde de membre et les services ne recevaient **aucun demandeur** : n'importe quel élève pouvait réécrire ou effacer le commentaire d'un camarade, ou celui du professeur. C'était un troisième défaut de la même famille que le premier, trouvé par l'audit et confirmé à l'étape A.6.

Refermé par `lessonCommentAuthorOrTeamMiddleware`, sur le motif de `routes/community/middlewares/comment-author-or-team.ts` : l'auteur, ou quiconque peut administrer le cours. Modérer les mots d'un autre n'est pas écrire du contenu, d'où la porte **ADMINISTER** et non **WRITE**.

### `compliance.ts:40` — vérifié, il ne fuyait pas

`assertCourseComplianceHistoryAccess` contrôlait déjà « soi-même, sinon ADMIN ou TUTOR du cours ». Un seul point à aligner : il lisait le rôle de groupe, donc refusait l'ADMIN d'organisation. Il consulte désormais `courseDataScope`, comme le carnet — la lecture s'élargit à qui y a droit, elle ne se restreint pour personne.
