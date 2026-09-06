# Scolarité — classes, matières, emploi du temps et assiduité

## Status

- Plan d'exécution. **Lot 4 livré le 4 septembre 2026**, et pas encore éprouvé dans l'application : le point d'arrêt 4 reste entier.
- **Révision du 5 septembre 2026 au soir, après le point d'arrêt 5bis** : **la colle n'est pas une séance**, et le colloscope devient une section à elle seule (§ La septième décision de fond, et lot 9). La séance reçoit un **type** — `cours`, `tp`, `tipe`, `preparation` —, la grille s'ouvre jusqu'à 22 h 30, et l'emploi du temps ne propose plus que les groupes de TP.
- **Deux lots ajoutés le 6 septembre 2026, et ils passent devant** : le **lot 10 — Les pièces jointes d'une séance** puis le **lot 11 — Le journal de bord**. L'ordre d'exécution est donc **10, 11, puis 6, 7, 8, 9**. Les numéros ne sont pas redistribués : trois jours de renvois croisés (« voir lot 9 », « le lot 6 ne couvre plus que… ») deviendraient faux d'un coup, pour ne gagner qu'une suite de nombres consécutifs.
- **Lot 5bis livré le 5 septembre 2026**, non déployé. 5bis.1 (une grille par classe) l'avait été avec le lot 5 ; 5bis.2 (les groupes) et 5bis.3 (la co-animation) le sont maintenant. Lots 6 à 8 non commencés.
- Fait suite à `prd/scolarite/README.md`, dont les lots 1 à 3 sont livrés et déployés. **Son § « Le cadrage » se lit d'abord** : il donne le motif de tout ce qui suit, et notamment de la prééminence de la scolarité sur le numérique.
- Deux décisions prises le 2 septembre 2026, qui débloquent ce plan :
  - **l'ancre de l'assiduité est la séance**, pas la leçon — ce que le README laissait explicitement en suspens (« Emploi du temps et absence matérielle — bloqué sur la décision de l'ancre ») ;
  - **la classe et la matière passent avant les nouveaux modules**, parce que rien de ce qui suit ne tient sans elles.
- **Révision du 2 septembre 2026 au soir** : l'égalité `classe = cohorte` était trop serrée. Les DS communs, les professeurs à plusieurs classes et les activités hors de ses propres classes ne rentraient pas. La classe devient une **cohorte spécialisée**, et un public est un **ensemble de classes** — voir la décision de fond, réécrite.
- **Arbitrages du 2 septembre 2026 au soir**, sur les esquisses de plan : **le trimestre entre au lot 4** (le conseil de classe et le bulletin se tiennent par trimestre) ; **le retard disparaît** — passé un délai l'accès à la salle est refusé, et cela compte comme une absence ; **le bulletin n'est pas implémenté ici, son API suffit** et devient le lot 7. Les trois sections concernées ont été réécrites.
- Deux décisions de plus, prises le même jour sur des précisions d'usage : **le coefficient a deux natures**, celui du devoir et celui de la matière, et une seule des deux entre au bulletin ; **la note brute n'est pas sur 20**, elle vaut le total que le correcteur a fixé et c'est l'harmonisation qui la ramène sur 20. Voir les deux sections « décision de fond » ci-dessous.
- **Renversement du 4 septembre 2026, au soir** : **l'emploi du temps devient récurrent**. Le modèle A — des séances concrètes uniquement — avait été choisi *en rédigeant ce plan*, par l'agent et sans consultation ; il est remplacé par une **règle qui engendre des séances matérialisées** (§ 5.1). L'écran passe à **EventCalendar** (MIT intégral), l'expansion à `rrule` avec la ruse d'azprose, et les heures se stockent **en heure murale** — le Maroc revient au GMT le 20 septembre 2026 et notre runtime l'ignore (§ 5.2). Le lot 5 livré le matin même est en partie refait (§ 5.6).
- **Révision du 4 septembre 2026** : trois précisions d'usage, venues du fonctionnement réel du centre. La **saisie appartient au service dans les deux schémas**, le professeur passe en **lecture seule sur ses classes** avec une demande de rectification ; et la **table d'anonymat rentre dans la plateforme**, parce qu'elle n'y demande aucun matériel. Voir § La sixième décision de fond, le lot 4ter et le lot 8.
- Ce plan est écrit dans l'autre sens que le précédent : l'écran d'abord, la table ensuite. Le lot 3 a livré un registre correct que personne ne pouvait relier à une classe ni à une discipline, et une page de moyennes qu'aucune entrée de menu n'annonçait. Ce n'est pas un défaut d'exécution, c'est un défaut de méthode : on a dessiné les tables, puis on a cherché quoi en montrer.

## Le défaut qu'on répare, nommé

Trois symptômes, une seule cause.

1. **Le menu disait le service, pas le travail.** Le groupe « Scolarité » contenait une entrée « Scolarité ». Un intitulé répété à l'identique par son unique enfant occupe une ligne pour ne rien apprendre. Corrigé (`f599633`) : l'entrée s'appelait « Correction des devoirs ». **Renommée « Épreuves » le 4 septembre 2026** : depuis le lot 4ter personne ne corrige dans la plateforme — le correcteur travaille sur le papier, la scolarité saisit, le professeur lit. Le nom promettait un geste que le produit n'offre pas, et ses cinq voisines (Moyennes, Trimestres, Matières, Classes, Grilles) nomment déjà leur objet. C'est le sous-titre qui porte le travail, et l'action de la ligne qui le nomme pour chacun : « Saisir les notes » à qui écrit, « Voir les notes » à qui lit.
2. **`/scolarite/moyennes` existait sans entrée de menu.** Page complète, servie, traduite, atteignable seulement par un bouton en bas de la liste des épreuves. Corrigé (`f599633`).
3. **Une épreuve n'appartient qu'à l'organisation.** `assessment` porte `organizationId`, `kind`, `heldOn`, `coefficient`, `scheme`, `isAnonymous` — et rien d'autre. Ni classe, ni matière. **C'est ce point qui n'est pas corrigé, et c'est le lot 4.**

Le troisième explique les deux premiers. Quand la seule dimension d'une épreuve est l'organisation, il n'y a qu'un écran possible — la liste de tout — et il ne peut porter que le nom du service. La navigation n'était pauvre que parce que le modèle l'était.

## L'écran avant la table

Ce que le service de scolarité fait, dans l'ordre où il le fait. Chaque lot ci-dessous existe pour servir une de ces lignes, et aucune table de ce plan n'est justifiée autrement.

| Ce que fait le service | L'écran | Lot |
| --- | --- | --- |
| Constitue ses classes pour l'année | Classes (les cohortes, renommées à l'écran) | 4 |
| Déclare ses matières et leurs coefficients | Matières | 4 |
| Planifie un DS de maths **commun à toutes les MPSI** le 12 octobre | Correction des devoirs, avec matière et classes visées | 4 |
| Publie le corrigé de ce DS en un geste, pour tout le niveau | Classeur — public multi-classes (`prd/espace-de-cours`) | C |
| Harmonise un devoir noté sur 107, une fois les copies corrigées | Épreuve — total réel et cibles ; notes en trois colonnes | 4 |
| Accorde des points à un élève qui a réclamé | Grille de report — la note brute s'amende, tout se recalcule | 4 |
| Lit la moyenne d'un élève **en maths**, celle de **sa classe**, et son rang | Moyennes — lecture par matière | 4 |
| Découpe l'année en trimestres | Trimestres — trois lignes, deux dates chacune | 4 |
| Classe les élèves au conseil de classe **du trimestre**, selon le barème d'un concours | Moyennes — lecture générale, grille au choix, trimestre au choix | 4 |
| Pose l'emploi du temps de MPSI 1 pour le trimestre | Emploi du temps — grille hebdomadaire par classe | 5 |
| Un professeur consulte ses propres créneaux | Emploi du temps — vue professeur | 5 |
| Le professeur fait l'appel en début de séance | Assiduité — l'appel, une classe en un écran | 6 |
| La scolarité reçoit un certificat et régularise | Assiduité — vue globale filtrée, dossier d'un élève | 6 |
| La scolarité voit qui décroche | Assiduité — récapitulatif par classe | 6 |
| Sort les bulletins du trimestre | *Aucun écran* — la lecture existe, le document viendra plus tard | 7 |

La dernière ligne est la raison d'être du module. Un service de scolarité ne compte pas les absences pour compter : il les compte pour repérer l'élève qui glisse. Tout écran d'assiduité qui n'aboutit pas à cette lecture-là a manqué sa cible, quelle que soit la justesse de ses tables.

## Ce que ce plan couvre

| Lot | Contenu | Dépend de |
| --- | --- | --- |
| 4 | La classe, la matière, le trimestre, les grilles de coefficients — le registre reprend ses axes | lots 1–3 |
| 4bis | `class_teacher` — l'affectation d'un professeur à une classe pour une matière | lot 4 |
| 4ter | La saisie au service, le professeur en lecture — scission lecture/écriture et demande de rectification | lot 4bis |
| 5 | L'emploi du temps — la règle et les séances qu'elle engendre | lot 4 |
| 5bis | Les groupes de TP et de colle, la co-animation, une grille par classe | lot 5 |
| 6 | L'appel sur séance et les justificatifs | lot 5 |
| 7 | L'API du bulletin — une lecture, aucun écran | lots 4 et 6 |
| 8 | La table d'anonymat — la plateforme tient le tableur, le matériel reste dehors | lot 4 |

## Ce que ce plan ne couvre pas, et pourquoi

Ne pas commencer ces chantiers, ne pas préparer de tables pour eux, ne pas « prévoir le coup » dans les migrations de ce plan.

- **Le bulletin comme document.** Tranché le 2 septembre 2026 au soir : **le bulletin n'est pas implémenté dans ce plan d'exécution ; en préparer l'API suffit.** La maquette, la mise en page, la sortie PDF et la question du gel (§ la note brute n'est pas sur 20) ne sont pas décidées, et rien ne presse tant que le document ne sort pas. Ce qui entre dans ce plan, c'est le **lot 7** : une lecture qui rend exactement ce que le bulletin portera, et rien de plus. Son contenu, lui, est déjà connu et ne se rediscutera pas : **une ligne par matière** — moyenne de l'élève, moyenne de la classe, rang dans la matière — **ni moyenne générale, ni coefficient de matière** ; plus les **absences du trimestre, justifiées et non justifiées comptées séparément**. Ce second point fait du lot 6 une dépendance du lot 7, et non plus un simple enrichissement. Voir les décisions sur les coefficients, sur les deux assiduités et sur le trimestre.
- **Le détail d'une grille de notation.** Le découpage d'un devoir en questions et en points, c'est-à-dire ce que le correcteur applique sur le papier. Il n'entre pas dans le produit — voir la décision sur l'harmonisation. Ne pas prévoir de table `question`, ni de colonne pour un barème détaillé : **seul le total des points est retenu**.
- **Le colloscope.** Une colle est à la fois une séance et une épreuve ; l'articulation des deux ne se tranche qu'une fois les deux tables posées. Reprendre après le lot 6.
- **Les salles comme ressource.** Dans le lot 5 la salle est un texte libre. Une table de salles avec détection de conflit est un chantier à part, et l'écrire trop tôt donnerait une contrainte qu'aucune école ne pourrait relâcher.
- **Les semaines A/B.** *(Révisé le 4 septembre 2026 : ce plan embarque désormais une règle de récurrence — voir § 5.1 — mais une seule par créneau. Une alternance A/B se pose comme deux règles à `INTERVAL=2` décalées d'une semaine, ce que la RFC 5545 exprime déjà ; aucun objet « semaine type » n'est ajouté pour autant, et rien dans le produit ne nomme la semaine A ou la semaine B.)*
- **L'emploi du temps vu par l'élève.** Grande valeur, mais c'est une surface LMS et non dashboard ; à traiter avec la refonte de `/lms`.
- **La numérisation, la lecture des codes-barres et l'annotation de copies** — **abandonnées** le 2 septembre 2026, et elles le restent : impression, liseuse portable, application intranet et scans se passent hors de la plateforme, sur du matériel que le centre possède déjà. **Ce qui est rouvert le 4 septembre 2026, et seulement cela : la table d'appariement** — la feuille de calcul que le service tient à la main aujourd'hui (élève, épreuve, code d'anonymat, salle). Elle n'exige aucun matériel, c'est de la donnée ; la laisser dehors oblige le service à tenir deux fois la même liste d'élèves. C'est le lot 8. La fermeture du 2 septembre visait la chaîne entière parce qu'on la croyait indivisible ; elle ne l'est pas.

## Vocabulaire : collisions à éviter

Le README avait déjà cette rubrique et elle a évité des dégâts. Elle s'allonge, et cette fois trois des collisions sont graves.

- **`session` est pris, et c'est la table d'authentification** (`schema.ts`, `session_id` sur les jetons). Nommer une séance `session` mettrait la table des séances à côté de celle des connexions. **La séance s'appelle `seance`.** Le dépôt a déjà des noms français dans ce domaine — `exam_paper` porte `matiere`, `filiere`, `concours`, `annee`, `epreuve` — donc le précédent existe.
- **`attendance` est pris**, par `group_attendance` : présent/booléen, par *leçon* de cours, sur un `groupmember`. C'est l'assiduité du LMS, servie par `/courses/[id]/attendance`. Elle **reste en place et n'est jamais jointe** par le nouveau domaine. Les deux assiduités coexistent volontairement : l'une dit « a ouvert la leçon », l'autre « était dans la salle ». Confondre les deux est le risque numéro un de ce plan. La nouvelle table s'appelle **`seance_attendance`**. Ce ne sont pas deux implémentations de la même chose — voir la décision de valeur ci-dessous.
- **`niveau`, `filiere` et `classe` sont trois mots distincts** et ne se substituent jamais l'un à l'autre. `MPSI` est un **niveau** ; `MP` est une **filière** — et aussi le niveau de seconde année de cette filière, ce qui n'autorise aucun raccourci ; `MPSI-1` est une **classe**, c'est-à-dire une cohorte. La constante `EXAM_PAPER_FILIERES` portait le mauvais mot et s'appelle désormais `EXAM_PAPER_NIVEAUX`. Voir « Le corollaire ».
- **`matiere` existe comme colonne libre** — `exam_paper.matiere`, un `varchar(60)` saisi à la main pour la bibliothèque de sujets. La nouvelle entité est une **table `subject`**, avec un identifiant. `exam_paper.matiere` n'est **pas** migrée dans ce plan ; la divergence est assumée et doit être consignée dans le commit qui crée `subject`, faute de quoi le prochain lecteur croira à un oubli.
- **`cohort` est la classe.** Pas de table `classe`. Voir la décision ci-dessous.
- **Trois choses s'appellent « grille » dans les conversations, deux seulement existent dans le code.** La *grille de report* est l'écran de saisie du TUTOR (§3.1, livré). La *grille de coefficients* est la table `coefficient_grid` (§4.6). La *grille de notation* — le découpage d'un devoir en questions et en points — **n'existe nulle part et ne doit pas être créée** : elle est établie sur le papier par les correcteurs. Employer le mot sans le qualifier dans un commit ou un nom de fichier est une faute.
- **`scheme` est pris**, par `assessment.scheme` — le schéma de correction, 1 ou 2. Une grille de coefficients ne s'appelle donc **ni** `weighting_scheme`, **ni** `coefficient_scheme` : deux « schémas » sans rapport dans le même domaine seraient illisibles. Retenu : **`coefficient_grid`** et `coefficient_grid_entry`.
- **`term` est un mot faible, `trimestre` est un mot trop précis.** La période de scolarité s'appelle **`academic_term`** : `term` seul se confond avec les termes de recherche et les durées, et `trimestre` inscrirait un compte de trois dans le schéma alors que la table n'en impose aucun. L'écran, lui, dit « Trimestre ». Voir la cinquième décision de fond.
- **Noms retenus** : tables `subject`, `academic_term`, `coefficient_grid`, `coefficient_grid_entry`, `seance`, `seance_attendance` ; domaines `subject`, `timetable`, `attendance-seance` pour `queries/`, `services/`, `routes/`, `validation/`. Les grilles restent dans le domaine `assessment` existant — elles ne servent qu'à lire le registre. Le domaine s'appelle `attendance-seance` et non `attendance` parce que `apps/api/src/services/attendance/` est déjà l'assiduité de leçon.

## La décision de fond : la classe est une cohorte **spécialisée**

`cohort` est déjà une entité d'organisation, nommée, avec ses membres (`cohort_member`), ses cours (`cohort_course`) et un statut. En créer une seconde dupliquerait l'appartenance, les invitations, le sélecteur et les droits — et il faudrait ensuite maintenir les deux en accord. La cohorte reste donc le support.

**Mais l'égalité pure `classe = cohorte` était trop serrée**, et le terrain l'a montré (2 septembre 2026). Trois usages ne rentrent pas dans une classe :

- **Les DS sont communs.** Dans un centre, toutes les classes d'un même niveau composent le même sujet sur un créneau commun. Publier le corrigé doit être **un seul geste** qui atteint tout le public concerné, pas un geste par classe.
- **Un professeur de langues a plusieurs classes.** L'affectation d'un enseignant n'est pas un lien unique.
- **Un professeur travaille avec des classes qui ne sont pas les siennes** : il colle, il corrige des copies de DS communs — parfois anonymes, donc sans même savoir de quelle classe elles viennent.

**Décision révisée : une classe est une cohorte spécialisée** — une liste figée d'élèves, un niveau, un emploi du temps, et des professeurs désignés. Ce qui la spécialise :

| Ce qui fait une classe | Comment |
| --- | --- |
| Un niveau | `cohort.niveau`, voir le corollaire ci-dessous |
| Une liste figée | `cohort_member`, existant, constitué en septembre |
| Un emploi du temps | les `seance` qui la visent, lot 5 |
| Des professeurs désignés | **`class_teacher`**, table neuve : (`cohort_id`, `subject_id`, `profile_id`) |

`class_teacher` n'est pas un confort. C'est ce qui donne un sens à « le professeur publie **pour ses classes** » : sans elle, « ses classes » n'est adossé à aucune donnée. Un professeur de langues y a simplement plusieurs lignes.

### Ce qui n'est pas une classe, et ne doit pas le devenir

La tentation immédiate est de créer des **cohortes dynamiques** — « toutes les MPSI » comme groupe qu'on fabrique pour publier. À écarter, et pour une raison précise : un groupe créé pour un geste devient une **seconde appartenance à maintenir**. Les élèves changent de classe en octobre, un redoublant arrive, et il faut alors se souvenir de tous les groupes ad hoc où il figurait. C'est le défaut qu'on venait d'éviter en refusant une table `classe` séparée ; le rouvrir sous un autre nom ne l'améliorerait pas.

**Deux mécanismes remplacent la cohorte dynamique, et couvrent les trois usages :**

1. **Une publication vise un *ensemble* de classes**, pas une. Une table de liaison, et à l'écran un sélecteur multiple avec un raccourci « toutes les MPSI » — qui est un **filtre sur le niveau**, donc calculé à l'instant du choix, jamais figé. Le public reste toujours dérivé des classes réelles : personne à synchroniser.
2. **Les activités multi-classes d'un professeur sont des objets à part**, pas des groupes. Une colle a un colleur et des élèves ; une correction de DS a un correcteur et un lot de copies — parfois anonymes, c'est-à-dire explicitement détachées de leur classe. Modéliser cela comme une appartenance serait faux : ce n'est pas « ce professeur a ces élèves », c'est « ce professeur a ce travail ». C'est la distinction que le terrain exprimait en disant que ces activités « se codent différemment ».

Reste à décider, **sans que cela change le modèle** : si les colles forment un module à part dans la scolarité ou une application distincte. C'est une question d'emballage et de navigation, pas de schéma ; la trancher au moment du colloscope.

### Ce qu'il faut accepter, et ce qu'il faut vérifier

Une cohorte porte un fil d'actualité et des objectifs. Une classe en héritera. Ce n'est pas absurde — une classe avec un fil d'annonces est plutôt un gain — mais c'est un effet de bord, pas une intention, et il doit être écrit dans le commit.

À vérifier avant d'écrire la première ligne du lot 4 : qu'une cohorte puisse exister **sans cours rattaché**. Une classe se constitue en septembre, ses cours viennent après. Si `cohort_course` est requis quelque part dans le parcours de création, le lot 4 commence par lever cette contrainte.

## Le corollaire : une classe porte un niveau, pas une filière

La classe est une cohorte, mais il manquait de dire **ce qu'une classe est une classe de**. La réponse n'est pas « une filière », et la nuance a des conséquences directes sur le schéma.

**Les filières scientifiques au Maroc sont au nombre de cinq** : MP, MPI, PC, PSI, TSI. (BCPST et PT existent ailleurs, pas ici.) Chaque filière dure deux ans, et **chaque année porte un nom qui n'est pas celui de la filière** :

| Filière | Première année | Deuxième année |
| --- | --- | --- |
| MP | MPSI | MP |
| MPI | MPII | MPI |
| PC | **PCSI** | PC |
| PSI | **PCSI** | PSI |
| TSI | TSI 1 | TSI 2 |

Trois choses à en retenir, dans l'ordre d'importance :

1. **MPSI n'est pas une filière, c'est la première année de la filière MP.** Le mot ne désigne jamais un cursus complet. Idem pour MPII, PCSI, TSI 1.
2. **PCSI est commune à deux filières.** Une classe de PCSI n'a **pas** de filière : la spécialisation en PC ou en PSI n'intervient qu'en deuxième année. Ce n'est pas une donnée manquante qu'on remplira plus tard, c'est une **indétermination réelle** — forcer une filière sur une classe de PCSI serait inventer une information.
3. **Quatre niveaux de deuxième année portent exactement le nom de leur filière** : `MP`, `MPI`, `PC`, `PSI`. Lu seul, `MP` ne dit pas s'il désigne le cursus ou sa seconde année — seul le contexte tranche. C'est ce qui interdit toute dérivation par le nom, dans un sens comme dans l'autre. TSI est au contraire le cas propre : `TSI 1` et `TSI 2` se distinguent tous deux de `TSI`.

**Décision : une cohorte porte un `niveau`, et la filière s'en déduit — quand elle se déduit.** Les neuf niveaux possibles sont `MPSI`, `MPII`, `PCSI`, `TSI1` en première année ; `MP`, `MPI`, `PC`, `PSI`, `TSI2` en seconde. Deux constantes dans `packages/utils/src/constants/` — la liste des filières, la liste des niveaux — et une table de correspondance `niveau → filière(s)` où `PCSI` en renvoie **deux**. Pas de table en base : l'ensemble est clos, minuscule et stable depuis des décennies.

**La définition qui range tout le reste : une classe est un niveau affublé d'un numéro.** `MPSI-1` et `MPSI-2` sont deux classes du niveau `MPSI`. Le niveau est la donnée, le numéro distingue les classes d'un même niveau, et l'intitulé affiché se **compose** à partir des deux. Il ne se décompose jamais dans l'autre sens : `cohort.name` reste un texte libre — d'autres organisations que des prépas en ont — et n'est pas une source d'information.

**Ce que cela corrige ailleurs :**

- **« Toutes les classes MPSI » est un regroupement par *niveau*, pas par filière.** Le partage d'un classeur évoqué dans `prd/espace-de-cours/README.md` visait la filière — c'était faux, et corrigé là-bas.
- **`EXAM_PAPER_FILIERES` portait un nom faux ; c'est corrigé.** La constante s'appelle désormais `EXAM_PAPER_NIVEAUX` (`ZExamPaperNiveau`, `TExamPaperNiveau`), car un sujet de concours vise bien un **niveau** — `MPSI` y côtoyait `MP` sous une étiquette qui ne pouvait désigner les deux. La liste plate reste juste ; seul son nom était trompeur.

  **La colonne persistée reste `exam_paper.filiere`**, et le facet public de la bibliothèque reste `?filiere=`. Les renommer demande une migration et touche des URL publiques — c'est un chantier à part, pas un effet de bord de celui-ci. La divergence entre le nom de code et le nom de colonne est documentée dans le fichier de validation ; ne pas la « réparer » sans décider du sort des URL.
- **Les grilles de coefficients gardent raison de rester libres** (§4.6). Un barème de concours vise une filière, mais une classe de PCSI n'en a pas — une clé étrangère vers la filière aurait rendu ces classes inclassables. Une grille nommée à la main n'a pas ce problème.

**Piège de nommage, à ne pas sous-estimer.** « MPSI 1 » désigne la *première classe de MPSI* — un établissement qui en compte trois a MPSI 1, MPSI 2, MPSI 3. « TSI 1 » désigne la *première année de TSI*, et un établissement à deux classes de TSI première année les appellera TSI 1-1 et TSI 1-2. Le même suffixe numérique veut donc dire deux choses selon le niveau qui le précède. C'est la raison concrète pour laquelle l'intitulé se compose et ne se décompose pas.

## La seconde décision de fond : deux natures de coefficient

Précision d'usage rapportée le 2 septembre 2026. Un seul mot recouvre deux objets qui n'ont ni la même portée, ni la même durée de vie, ni le même lecteur. Les confondre produirait un bulletin faux et un conseil de classe impraticable.

**1. Le coefficient de devoir** — à l'intérieur d'une matière, il pèse les épreuves les unes contre les autres dans la moyenne trimestrielle de cette matière. Un DS de quatre heures ne pèse pas comme une colle. **C'est l'usage principal et quotidien** : le coefficient varie bien plus devoir par devoir que matière par matière. Il existe déjà — `assessment.coefficient`, posé au lot 2 — et c'est le seul que le bulletin emploie.

**2. Le coefficient de matière** — il pèse les matières les unes contre les autres pour produire une moyenne générale et un classement global. En prépa il ne vient pas de l'établissement : **chaque concours a le sien** (CNC, Mines-Ponts, Centrale…), donc il n'y en a pas un mais plusieurs, et aucun n'est la vérité. Le centre s'en sert pour attribuer les bourses de mérite et les prises en charge de frais, en conseil de classe.

Ce qui en découle, et qui commande le lot 4 :

- **Le bulletin ne porte pas de moyenne générale, ni aucun coefficient de matière.** Il porte une ligne par matière : la moyenne de l'élève, la moyenne de la classe, son rang dans la matière. C'est l'usage des prépas, pas une limitation à corriger — ne pas « améliorer » le bulletin en y ajoutant une générale.
- **Un coefficient de matière n'appartient donc pas à la matière.** Une colonne sur `subject` donnerait une valeur là où plusieurs coexistent. Il vit dans une **grille nommée**, qu'on choisit, duplique et modifie — c'est une table, §4.6.
- **La moyenne générale est un outil du STAFF, pas un document.** Elle se calcule à la demande, avec la grille choisie à cet instant, et ne s'écrit nulle part. Changer de grille ne réécrit rien : c'est une lecture, pas un enregistrement.
- **L'ergonomie est le vrai livrable.** Une grille se compare à une autre en quelques secondes, sinon le conseil de classe retourne au tableur. La souplesse prime sur la contrainte : aucune grille n'est « celle de l'établissement », aucune n'est obligatoire.

Cette décision **remplace la conclusion du §4.1** telle qu'elle était écrite (« ne pas anticiper la table de liaison »). Sa prémisse tenait — le coefficient de matière n'est pas une colonne de `subject` — mais le besoin n'est plus hypothétique : il est établi, daté, et c'est lui qui rend le conseil de classe possible.

## La troisième décision de fond : la note brute n'est pas sur 20

Précision d'usage rapportée le 2 septembre 2026, le même jour que la précédente. Elle invalide une hypothèse posée au lot 2 et jamais questionnée : « les notes sont sur 20 ».

**Un devoir vaut le total de points que le correcteur lui a donné** — 107, 63, ce qu'il veut. La note est attribuée question par question, et le total final n'est pas rond parce qu'il n'a pas à l'être. Puis vient l'**harmonisation** : une mise à l'échelle affine, **devoir par devoir**, qui ramène les notes sur 20 en fixant où tombent la plus basse et la plus haute (05 et 18, par exemple).

**Le détail de la notation reste dehors.** Un devoir de prépa est une *composition* — y compris en maths et en physique — et le correcteur garde toute latitude d'appréciation, question par question. Ce découpage se fait sur le papier ; la plateforme n'en retient que le **total des points**. Modéliser les questions donnerait au produit une autorité qu'il n'a pas sur le travail du correcteur, et une saisie que personne ne ferait.

**Pourquoi cette tradition, et ce qu'elle commande.** Une prépa prépare à des **concours**, pas à des examens : on n'y est pas reçu à une note, on y est classé. **Le rang prime sur la note.** Un produit qui affiche une note sans son rang a manqué l'essentiel de ce que le lecteur cherche.

Ce qui en découle :

- **Deux nombres coexistent pour une même copie** : la note brute (`53/107`, ce que le correcteur a écrit) et la note harmonisée (`13,4/20`, ce qui se compare). La vue des notes porte les deux, plus le rang — trois colonnes, §4.4.
- **La brute ne se moyenne jamais.** Faire la moyenne d'un `/107` et d'un `/63` n'a aucun sens. Toute moyenne, toute pondération par coefficient, tout classement porte sur l'**harmonisée**.
- **L'harmonisation ne change aucun rang au devoir.** Une fonction affine croissante préserve l'ordre : si elle bougeait un rang, elle serait fausse. Son objet n'est pas de départager les élèves d'un devoir — le brut y suffit — mais de rendre **deux devoirs comparables** pour qu'on puisse les moyenner. C'est le test le plus court de sa justesse.
- **Elle n'est pas persistée**, comme la moyenne générale (invariant 9). Seuls les paramètres le sont : total réel, cible basse, cible haute. La note harmonisée se recalcule à la lecture.

**Ce qui est cassé aujourd'hui, et qu'il faut réparer au lot 4.** `MAX_ASSESSMENT_VALUE = 20` est écrit en dur dans `packages/utils/src/validation/assessment/assessment.ts`, appliqué par `ZReportResults` **et** par `toReportPayload` côté grille de saisie. Un 53/107 est refusé des deux côtés. La borne doit devenir le total de l'épreuve, pas une constante.

**Les cibles se fixent devoir par devoir, à la main, et c'est un jugement.** Elles ne sont ni une constante de l'établissement, ni un réglage qu'on pose une fois. Le correcteur les choisit d'après la prestation d'ensemble de la classe **et la difficulté du sujet** : sur un devoir les meilleurs franchissent 90 % des questions, sur un autre ils plafonnent à 60 % — et dans les deux cas le meilleur doit se retrouver là où il mérite d'être sur 20. C'est précisément ce que l'affine sur les **extrêmes observés** produit : elle envoie la copie la plus faible sur la cible basse et la meilleure sur la cible haute, quel que soit le pourcentage du barème réellement atteint. Trois champs sur le formulaire d'épreuve, et rien de plus : **total des points, cible basse, cible haute**.

**La réclamation, et pourquoi elle décide de l'architecture.** Un élève conteste sa correction et obtient des points de plus. Sa note brute change **après coup** — donc les extrêmes peuvent changer, donc toutes les notes harmonisées du devoir changent, donc les moyennes de matière et les classements changent. Une note harmonisée écrite en base serait périmée à la première réclamation, et rien ne signalerait qu'elle l'est.

D'où la règle, qui n'est pas une préférence d'ingénierie mais une conséquence de l'usage : **la base stocke la note brute et les trois paramètres du devoir ; tout le reste est une fonction, pas une valeur.** Persister une note harmonisée reviendrait à figer le résultat d'un calcul dont une entrée bouge encore.

**Un point laissé ouvert** — le signaler plutôt que le trancher seul : **le gel**. Une réclamation tardive déplace la note harmonisée de toute la classe. Les rangs au devoir ne bougent pas (invariant 10), les moyennes de matière si. C'est sans conséquence tant qu'aucun bulletin n'est sorti ; dès qu'il l'est, il faut savoir si le document reflète l'état du jour ou l'état figé à son édition. Cette décision appartient au lot des bulletins, pas à celui-ci.

À noter en passant, sans rien construire maintenant : `assessment_result` ne distingue pas une **correction après réclamation** d'un premier report. Reporter une note amendée ré-estampille `reported_by_profile_id` et `reported_at`, et l'historique de la note d'avant est perdu. Acceptable au lot 4 ; à rouvrir si le service de scolarité demande à tracer les réclamations.

## La quatrième décision de fond : les deux assiduités n'ont pas le même rang

Le plan les séparait déjà — nom, dossier, invariant, test. Il ne disait pas **pourquoi**, et une séparation dont on a oublié le motif finit toujours par être « simplifiée » par quelqu'un de bien intentionné. Le motif, écrit une fois pour toutes :

- **L'assiduité du LMS est une commodité**, au même titre que tout le contenu numérique. « A ouvert la leçon » est une information de suivi, utile au professeur, **sans aucune autorité** — exactement comme les évaluations numériques n'en ont aucune sur la notation. Un élève qui a 36 heures de cours par semaine n'a pas à répondre d'une présence en ligne (README § Le cadrage).
- **L'assiduité de séance est un acte de scolarité.** Elle est **reportée dans le bulletin**. Le professeur la constate en séance, l'application l'agrège, la scolarité en dispose. Elle engage l'établissement vis-à-vis de la famille.

C'est la même asymétrie que celle qui sépare le carnet de notes numérique du registre de notation, et elle se lit de la même façon : **ce qui figure sur un document remis à la famille ne se mélange pas avec ce qui aide un professeur à se repérer.** Toute proposition de fusionner les deux tables, de partager un service ou de nourrir l'une avec l'autre se refuse sur ce motif, pas sur un argument de nommage.

**Ce que le bulletin en retient** : deux comptes distincts sur la période — les absences **justifiées** et les absences **non justifiées**. Distincts, jamais additionnés en un total unique : c'est leur écart qui se lit.

Deux conséquences, qui corrigent le lot 6 tel qu'il était écrit :

1. **Le statut relevé et la justification sont deux actes séparés, par deux personnes, à deux moments.** Le professeur constate ce qu'il voit en séance ; le certificat médical arrive plus tard, chez la scolarité. Un statut `excused` posé à l'appel dirait la même chose que les colonnes de justification, et les deux divergeraient — voir §6.1.
2. **Le décompte est celui d'une période.** Un bulletin couvre un trimestre, donc l'agrégation est bornée par des dates. La période n'attend plus le lot des bulletins : voir la cinquième décision de fond, elle est posée au lot 4.

## La cinquième décision de fond : le trimestre est l'unité de temps de la scolarité

Précision d'usage rapportée le 2 septembre 2026 au soir, et elle déplace une table d'un lot à l'autre : **le conseil de classe et le bulletin se tiennent par trimestre**. Ce n'est donc pas une commodité de filtrage qu'on ajouterait plus tard — c'est le cadre dans lequel toutes les lectures de ce plan ont un sens.

Sans lui, la lecture générale du §4.4 — celle qui sert aux bourses de mérite — classerait les élèves sur **l'année entière écoulée à ce jour**, et personne ne s'en apercevrait : le nombre s'affiche, il est simplement faux au regard de l'usage. Un défaut silencieux vaut qu'on pose la table tout de suite.

**La table `academic_term`**, au lot 4 : `organization_id`, `name` (« Trimestre 1 »), `starts_on`, `ends_on` (dates, bornes incluses), `position`, horodatages d'usage. Unicité sur (`organization_id`, `name`).

- **Le nom de la table est neutre, l'écran dit « Trimestre ».** `term` seul est trop faible dans un dépôt où le mot sert déjà à parler de recherche et de durée ; `trimestre` fixerait un compte de trois dans le schéma, alors qu'un centre qui travaille en semestres n'a aucune raison d'être refusé par une table. Le mot d'usage est en français à l'écran, comme « Classes » l'est pour les cohortes.
- **Les trimestres d'une organisation ne se chevauchent pas.** Vérifié dans le service, pas par une contrainte d'exclusion : deux périodes qui se recouvrent feraient compter deux fois la même note et la même absence. Test obligatoire.
- **Rien n'est rattaché à un trimestre par une clé étrangère.** Une épreuve appartient au trimestre dans lequel tombe son `held_on` ; une absence, à celui dans lequel tombe le `starts_at` de sa séance. C'est l'invariant 9 appliqué au temps : la période est un intervalle, l'appartenance se lit, elle ne se stocke pas. Une colonne `term_id` deviendrait fausse dès qu'on corrigerait une date.
- **Ce qui tombe hors de toute période est visible, pas silencieux.** Une épreuve hors trimestre n'entre dans aucun bulletin ; les écrans la montrent comme telle, avec de quoi la corriger — même doctrine qu'une épreuve sans matière au §4.2.

**Le sélecteur de trimestre est un élément d'écran, pas un paramètre d'URL qu'on oublie.** La page des moyennes s'ouvre sur le trimestre courant — celui dont l'intervalle contient la date du jour — et non sur « tout ». Si aucune période ne contient la date du jour, elle s'ouvre sur la dernière close, et le dit.

## La sixième décision de fond : la saisie appartient au service, le professeur lit

Prise le 4 septembre 2026, sur le fonctionnement réel du centre. Elle renverse la doctrine « le professeur note » que les lots 1 à 3 ont livrée, et elle vaut pour les **deux** schémas.

**Le fait matériel d'abord.** Sous anonymat, les copies sont **mélangées** : un correcteur reçoit un paquet qui ne correspond pas à ses classes, et le nom de l'élève ne lui est pas connu quand il note. Il ne peut donc pas saisir — ni dans la grille de sa classe, qu'il ne tient pas devant lui, ni dans aucune autre. Le schéma 1, où il le pourrait, ne suffit pas à justifier un second chemin d'écriture : deux chemins pour un même objet, et personne ne sait plus, devant une note, qui a le droit de la corriger.

**La règle, donc, sans condition de schéma :**

- **le correcteur remet les copies papier, le service de scolarité saisit.** `ASSESSMENT_RESULT_WRITE` passe à ADMIN + STAFF ; le TUTOR la perd ;
- **le professeur garde une lecture seule sur les résultats des classes dont il a la charge**, et rien au-delà — donc adossée à `class_teacher`, qui cesse d'être un confort du classeur pour devenir la table qui définit sa vue ;
- **un changement se demande, il ne se fait pas** : un bouton en bas de la grille adresse une **demande de rectification** au service, qui décide et saisit.

**Pourquoi minimiser la surface d'écriture plutôt que la partager.** Ce n'est pas une question de confiance ni de droit théorique : deux personnes qui peuvent corriger la même note finissent par se contredire, et le conflit se règle entre des gens qui travaillent dans le même bâtiment. Un seul point d'écriture rend la contradiction impossible avant qu'elle n'ait lieu, et donne au service la trace de qui a demandé quoi.

**Ce que cela coûte en code, et qu'il faut voir avant de commencer.** `ASSESSMENT_RESULT_WRITE` sert aujourd'hui de laissez-passer en **lecture** : neuf routes du domaine sont gardées par « `AGGREGATE` ou `RESULT_WRITE` », où la seconde signifie « le côté enseignant lit le registre ». La retirer au TUTOR sans rien d'autre ne lui ôterait pas la plume : elle l'aveuglerait. Le travail réel est de **scinder la lecture de l'écriture** — une capacité `assessment:read` tenue par les trois rôles, dont la **portée** est restreinte aux classes du professeur dans le service, comme `requireClass` le fait déjà pour les classes. Une portée ne s'exprime pas dans la matrice de capacités ; elle s'applique là où la donnée est lue.

**Les deux points ouverts ont été tranchés le 4 septembre 2026 :**

- **L'étendue de sa lecture : la classe entière, toutes matières.** C'est la vue dont un conseil de classe a besoin, et un professeur de prépa suit ses élèves au-delà de sa discipline. `subject_id` reste sur `class_teacher` — il dit ce qu'il enseigne, dont l'emploi du temps a besoin — mais il ne restreint pas la lecture.
- **La demande de rectification est un fil de messages, pas une file de travail.** Le mécanisme des commentaires, posé sur l'épreuve : le professeur écrit ce qu'il a vu, la scolarité le lit sur l'épreuve concernée et agit. Ni état, ni destinataire, ni accusé. Un message appartient à son auteur, qui seul peut le retirer.

**Collision de vocabulaire à ne pas laisser s'installer.** « Réclamation » est déjà pris dans ce plan : c'est l'**élève** qui conteste sa correction et obtient des points (§ La note brute n'est pas sur 20). La demande du **professeur au service** est une autre chose, avec un autre auteur et un autre destinataire. Les nommer pareil produirait deux tables homonymes ; le second geste s'appelle **demande de rectification**.

## La septième décision de fond : la colle n'est pas une séance

Prise le 5 septembre 2026, en éprouvant le lot 5bis sur un emploi du temps réel. Elle révise le lot 5bis, qui posait « l'appel se fait sur le groupe dans les deux cas », et elle ouvre un lot.

**Les groupes de colle ne sont pas fixes.** Un trinôme tourne d'une semaine à l'autre : ce n'est pas un découpage stable qu'on inscrirait dans une séance, c'est une affectation qui change à chaque tour. Une séance qui nommerait un groupe de colle dirait donc faux dès la semaine suivante.

**Ce qui se fixe, dans une colle, c'est le colleur** — et il peut y en avoir plus de trois sur le même créneau, chacun dans sa salle avec son trinôme. Cela contredit deux choses posées au lot 5bis : la borne de quatre professeurs par séance, et l'idée qu'une heure du même créneau se distingue par son groupe.

**Conséquences, et elles sont nettes :**

- L'emploi du temps ne propose que les groupes de **TP**. Les groupes de colle continuent d'exister — on les compose dans l'écran Classes —, mais aucune séance ne les nomme.
- Le **colloscope est un autre objet**, avec ses propres tables, sa propre grille et sa propre section du tableau de bord. L'emploi du temps sous sa forme actuelle n'y convient pas, et l'y forcer abîmerait les deux.
- L'assiduité des colles ne passera donc pas par `seance_attendance`. Le lot 6 ne couvre plus que les séances ; l'appel des colles appartient au lot 9.

**Référence** : `https://github.com/texbouja/azprose` porte déjà toute la chaîne — import des colloscopes, fiches d'élèves, évaluation par les professeurs. C'est la source à lire **avant** d'écrire le lot 9, pas après.

## La huitième décision : la séance porte un type

Quatre valeurs, et chacune commande un comportement plutôt qu'une couleur :

| type | ce qu'il change |
| --- | --- |
| `cours` | le cas ordinaire, classe entière |
| `tp` | vise un groupe, et se dédouble sur le même créneau |
| `tipe` | deux professeurs, une salle, pas de cours |
| `preparation` | se tient le soir, entre 20 h et 22 h |

La dernière ligne a une conséquence immédiate : **la grille s'ouvre jusqu'à 22 h 30**. Elle s'arrêtait à 20 h, ce qui cachait les préparations sans rien dire — un créneau posé le soir existait en base et n'apparaissait nulle part.

## Invariants

Non négociables. Chacun est couvert par un test dans le lot qui l'introduit.

1. **Le nouveau domaine ne joint jamais `group_attendance`, ni `lesson`, ni `submission`.** L'assiduité de séance et l'assiduité de leçon ne se rencontrent nulle part. Motif : seule la première fait autorité, seule la première va au bulletin.
2. **Une `seance` n'est jamais jointe à `session`.** Aucune requête ne mentionne les deux.
3. **L'appel est fait par qui tient la salle : le professeur.** `ATTENDANCE_MARK` est accordée à ADMIN et TUTOR, jamais à STAFF ; le STAFF régularise, il ne fait pas l'appel. *(Révisé le 4 septembre 2026 : cet invariant s'adossait à la symétrie « une note et une présence ont le même auteur ». Elle est fausse depuis que la saisie des notes est passée au service. Le motif tient sans elle, et il est meilleur — la présence se constate là où elle a lieu, la note se recopie d'une copie papier.)*
4. **Une justification n'est jamais posée par un TUTOR.** `ATTENDANCE_JUSTIFY` est accordée à ADMIN et STAFF. La symétrie avec le registre est délibérée : celui qui constate n'est pas celui qui excuse. Le corollaire est dans le schéma — le constat et l'excuse sont deux jeux de colonnes, jamais un statut unique (§6.1).
5. **Aucune appartenance d'élève à l'établissement n'est créée par ce plan.** *(Précisé le 5 septembre 2026 : `class_group_member` subdivise une classe et n'existe pas sans elle — ce n'est pas une seconde appartenance au sens de cet invariant. Voir § 5bis.2.)* Aucune ligne `groupmember` — les élèves sont désignés par `profile_id`, comme `assessment_result` le fait déjà. Et **aucun groupe n'est fabriqué pour viser un public** : une publication, une épreuve ou une activité enregistrent les **classes** qu'elles visent, jamais une liste d'élèves. `cohort_member` reste la seule appartenance, et elle n'existe que pour les classes.
6. **Une `seance_attendance` n'existe pas sans `seance`.** Pas d'appel flottant sur une date.
7. **`exam_paper.matiere` n'est pas touchée.** Aucune migration de ce plan ne l'écrit ni ne la lit.
8. **Aucun coefficient de matière n'entre dans une moyenne par matière.** La moyenne d'une matière est pondérée par le seul `assessment.coefficient`. Une grille n'intervient que dans la lecture générale, jamais en deçà.
9. **Rien de dérivé n'est persisté** — ni note harmonisée, ni moyenne, ni rang, ni classement général. Seuls le brut et les paramètres (total, cibles, coefficients, grille) sont en base ; tout le reste se recalcule à la lecture. Mémoriser un classement reviendrait à figer un nombre dont la grille aura changé.
10. **L'harmonisation préserve l'ordre.** Pour un même devoir, le classement sur les notes harmonisées est identique au classement sur les notes brutes. Test obligatoire du lot 4, ex æquo compris.
11. **Aucune moyenne ne porte sur des notes brutes.** Toute moyenne, toute pondération et tout classement multi-devoirs part de l'harmonisée.
12. **Toute lecture de bulletin est bornée par un trimestre.** Aucune moyenne de matière, aucun classement général, aucun compte d'absences n'est rendu sur « toute l'année » par défaut. Et aucune ligne n'est rattachée à une période par une clé étrangère : l'appartenance se lit sur les dates.
13. **Il n'existe pas d'état « en retard ».** `seance_attendance.status` a deux valeurs. Aucune colonne, aucun écran, aucun compte ne mesure des minutes de retard.

## Lot 4 — La classe et la matière

Le lot le plus ingrat et le plus rentable : il ne crée presque aucun écran neuf, et sans lui les deux suivants n'ont pas d'unité à laquelle se rattacher.

### 4.0 Le trimestre — **livré le 3 septembre 2026**

**Le geste.** En septembre, la scolarité découpe l'année : trois périodes, deux dates chacune. Elle n'y revient plus, sauf pour corriger une date de fin.

**L'écran.** *Scolarité → Trimestres*, sous la même section que Matières. Un tableau de trois lignes, édité **en place** : nom, début, fin. Une création, un renommage, une suppression. Un chevauchement est **refusé au moment de l'enregistrement**, avec un message qui nomme la période en conflit — pas un avertissement qu'on peut ignorer.

**Ce que l'API doit rendre.** Une liste ordonnée de `{ id, name, startsOn, endsOn }` pour l'organisation, et le fait dérivé dont tous les autres écrans ont besoin : **quel trimestre contient aujourd'hui**. Ce dernier est calculé par le service, jamais recalculé dans chaque page — sinon trois écrans finiront par ne pas s'accorder sur la période courante.

**Les couches.** `packages/utils/src/validation/assessment/` pour `ZCreateAcademicTerm` et `ZUpdateAcademicTerm` (les dates vont par paire, `starts_on <= ends_on`, refusé sinon) ; `packages/db/src/queries/assessment/` pour la table ; le service porte la règle de non-chevauchement, parce qu'elle interroge les autres lignes et n'est donc pas exprimable en validation ; écriture sous `assessment:plan`, la même paire ADMIN + STAFF que la planification d'épreuve.

**Le test.** Trois périodes contiguës passent ; une quatrième qui recouvre la deuxième, même d'un seul jour, échoue ; une période dont la fin précède le début est refusée en validation. Et la fonction « trimestre courant » rend `null` — pas une exception, pas la première période — quand aucune ne contient la date du jour.

**Pourquoi en premier.** C'est le plus petit écran du lot, et tout le reste s'y adosse : la page des moyennes, le récapitulatif d'assiduité et l'API du bulletin s'ouvrent tous sur une période. Livré en dernier, il obligerait à réécrire trois lectures déjà faites.

**Livré** (migration `0016`, table `academic_term`, quatre routes sous `/assessment/terms`, l'écran *Scolarité → Trimestres*, treize tests). Trois choses valent d'être relues :

- **Le chevauchement est refusé des deux côtés, et le message vient du client.** Le service refuse en 409 et nomme la période en conflit ; l'écran refait le même calcul avant d'envoyer, parce qu'il tient déjà la liste — le serveur ne tient que la règle. C'est ce qui permet de nommer le conflit sous le champ plutôt que dans une alerte après coup.
- **Les deux dates voyagent ensemble, même à la mise à jour.** `ZUpdateAcademicTerm` exige `startsOn` et `endsOn` alors que `name` reste optionnel : une règle d'ordre ne se vérifie pas contre une valeur que la charge utile ne porte pas, et un `partial` aurait poussé le contrôle dans le service.
- **`currentTermId` voyage avec la liste**, dans la même charge utile. Le fait est calculé une fois par le service ; aucune page ne refait « quelle période contient aujourd'hui ».

**Ce qui n'est pas fait, et qui n'est pas un oubli** : aucune lecture n'est encore bornée par un trimestre. Le sélecteur de la page des moyennes viendra au §4.4 — la table et le fait « trimestre courant » existent pour qu'il puisse l'être, l'invariant 12 n'est pas encore tenu.

### 4.1 La table `subject`

`organization_id`, `name`, `short_name` (l'étiquette de la grille d'emploi du temps — « Maths », pas « Mathématiques »), `position` pour l'ordre d'affichage, les horodatages d'usage. Unicité sur (`organization_id`, `name`).

**Pas de colonne `coefficient` sur `subject`.** Le coefficient de devoir vit sur l'épreuve (`assessment.coefficient`) ; le coefficient de matière vit dans une grille nommée (§4.6), parce qu'il y en a plusieurs à la fois — un par concours, plus ceux que le centre se donne. Une colonne ici forcerait à en élire un, et le premier conseil de classe le contredirait.

### 4.2 `assessment` reprend ses deux axes — mais la classe est un ensemble

Ajouter `subject_id` sur `assessment`, **nullable**. Nullable, et c'est un choix à défendre : des épreuves existent déjà en production sans matière. La rendre obligatoire imposerait un remplissage arbitraire à la migration, c'est-à-dire une donnée inventée dans une colonne que personne ne pourra plus distinguer d'une saisie réelle. Le nul dit la vérité : « on ne sait pas ». L'écran, lui, l'exige à la création, et signale les épreuves non rattachées avec un moyen de les corriger.

**En revanche, pas de `cohort_id`.** Ce plan prévoyait une colonne unique ; le DS commun l'invalide. Une même épreuve est composée par toutes les classes d'un niveau, et une colonne singulière obligerait soit à dupliquer l'épreuve autant de fois qu'il y a de classes — avec des coefficients et des cibles d'harmonisation à tenir en accord à la main — soit à laisser la colonne vide, c'est-à-dire à perdre l'information.

**Table de liaison `assessment_cohort`** (`assessment_id`, `cohort_id`), unicité sur la paire. Une épreuve vise une classe, plusieurs, ou aucune. Le sélecteur propose « toutes les MPSI », qui est un filtre sur `cohort.niveau` **résolu à l'instant du choix** : ce sont les classes qui sont enregistrées, jamais le filtre.

Deux conséquences en cascade, à ne pas oublier :

- **La grille de report s'ouvre sur l'union des classes visées** (§4.3), pas sur une seule.
- **L'harmonisation porte sur l'épreuve entière** (§4.7), donc sur toutes les classes ensemble. C'est correct et c'est même le fait : un DS commun se harmonise en une fois, sinon le rang inter-classes n'a plus de sens. À dire dans le commit, parce que la lecture inverse — harmoniser classe par classe — paraît naturelle et serait fausse.

### 4.3 Ce que la grille de report y gagne

Le commit `5e1b222` a ouvert la grille à tous les élèves de l'organisation, faute de mieux. Avec `assessment_cohort`, la grille s'ouvre **sur l'union des classes visées par l'épreuve**, avec l'ajout d'un élève hors classe resté possible. C'est la correction d'un pis-aller, pas une fonctionnalité neuve — le dire ainsi dans le commit.

Sur un DS commun, la grille peut donc porter plusieurs centaines de lignes. Elle doit se **filtrer par classe** pour la saisie, sans que ce filtre ne change l'épreuve ni son harmonisation.

*(Révisé le 4 septembre 2026 : le motif écrit ici — « un professeur reporte les copies qu'il a corrigées, pas les 300 du niveau » — est caduc, la saisie appartient au service. Le filtre reste, avec deux motifs qui valent au moins autant : le service saisit un paquet de copies à la fois, et le professeur lit ses classes et non le niveau. Sous anonymat le paquet ne suit ni les classes ni les salles, et c'est le lot 8 qui donne alors le bon axe de saisie — le code.)*

**Livré le 4 septembre 2026.** Le sélecteur n'apparaît qu'au-delà d'une classe visée — une grille d'une seule classe n'a rien à filtrer — et affiche « n élèves sur N » pour que personne ne croie la grille tronquée. Trois choses à ne pas défaire :

- **Le filtre cache, il n'enlève pas.** `rows` reste entier ; seul le rendu est filtré. Une note saisie sous MPSI 1 part bien à l'enregistrement après un passage sur MPSI 2, et l'harmonisation — qui porte sur l'épreuve entière — ignore ce que le correcteur regarde.
- **Le trombinoscope porte les classes de chacun.** `listStudentsInCohorts` rend `cohortIds` par élève au lieu d'un `selectDistinct` sur le seul profil : un élève assis dans deux classes visées apparaît sous chacune, et reste **une seule ligne** — la grille tient une note par copie, pas une par classe.
- **Un élève d'aucune classe visée** — ajouté à la main, ou noté avant que les classes ne soient nommées — n'appartient à aucun filtre et n'apparaît que sans filtre. L'écarter de toutes les vues aurait caché une note que plus personne ne retrouve.

### 4.4 Les moyennes — deux lectures, pas une

`/scolarite/moyennes` gagne un filtre par classe **et un sélecteur de trimestre**, puis se scinde en deux lectures qui ne se mélangent jamais. Le trimestre borne les trois lectures ci-dessous : une moyenne de matière, un rang et un classement général portent sur une période, jamais sur « tout ce qui existe » (invariant 12).

**La lecture par devoir — trois colonnes, jamais deux.** Pour une épreuve : la **note brute** telle que le correcteur l'a écrite (`53/107`), la **note harmonisée** sur 20 (§4.7), et le **rang**. Les trois ensemble, toujours : la brute seule n'est pas comparable, l'harmonisée seule cache ce qui a été corrigé, et sans le rang le lecteur de prépa n'a pas ce qu'il cherche.

**La lecture par matière — celle du bulletin, celle qui compte.** Pour une classe et une matière : la moyenne de chaque élève sur les notes **harmonisées**, pondérée par le seul coefficient des épreuves ; la **moyenne de la classe** ; le **rang** de l'élève dans la matière. Une ligne par matière, et rien qui les additionne.

**La lecture générale — celle du conseil de classe.** Un sélecteur de grille (§4.6), vide par défaut. Grille choisie, la page affiche une moyenne générale et un classement global ; grille changée, tout se recalcule sans rien écrire. C'est la lecture qui sert aux bourses de mérite et aux prises en charge.

Les absences restent exclues du numérateur **et** du dénominateur, jamais comptées zéro — comportement du lot 3, ne pas le changer. Une matière absente de la grille est traitée de la même façon : **exclue du calcul, pas pondérée à zéro**. Deux choses différentes, et la seconde fausserait la moyenne au lieu de l'ignorer.

**Ce qui disparaît ici, et pourquoi ce n'est pas une régression.** `studentAverages` (`apps/dashboard/src/lib/features/assessment/utils/assessment-utils.ts`) calcule aujourd'hui **une seule moyenne pondérée sur toutes les épreuves de l'organisation**, matières confondues. Elle était juste tant qu'une épreuve n'avait pas de matière ; elle devient un mélange de maths et de philo dès que `subject_id` existe. Elle doit être remplacée, pas étendue — et le commit doit dire que ce nombre-là n'a jamais eu de sens en prépa, faute de quoi le prochain lecteur le rétablira.

### 4.5 Les écrans de gestion — **livrés le 4 septembre 2026**

Trois écrans neufs, sobres : **Matières** (liste, création, renommage, ordre) sous la section Scolarité, **Trimestres** (nom, date de début, date de fin — trois lignes pour une année, un refus net si deux périodes se recouvrent), et **Classes** qui est une vue de cohortes filtrée et renommée — pas une seconde gestion de cohortes.

L'écran Trimestres est le plus petit du lot et il se livre en premier : sans lui, la page des moyennes n'a pas de quoi se borner, et on prendrait l'habitude de la lire sur l'année.

L'écran Classes porte le **niveau** de chaque classe : une colonne `niveau` sur `cohort`, nullable (les cohortes existantes n'en ont pas et n'ont pas à en inventer un), choisie dans la liste close des neuf niveaux. La filière s'affiche en dérivé, et **reste vide pour une classe de PCSI** — l'écran doit le montrer comme une indétermination normale, pas comme un champ à remplir. Voir « Le corollaire » ci-dessus.

**Le droit du STAFF s'écrit ici, et sur `niveau` — pas sur la cohorte.** Constaté le 3 septembre 2026 en visitant le dashboard avec un compte STAFF : la scolarité voyait la liste des cohortes, n'en ouvrait aucune, et se voyait offrir un bouton de création qui répondait 403 (`prd/espace-de-cours/plan-execution.md` § F.1 corrigé). La réparation immédiate a été de **cacher Cohortes au STAFF**, comme Cours et Médias, parce que la capacité qui l'aurait ouverte lui aurait donné **toutes** les cohortes de l'organisation — y compris celles qui ne sont pas des classes.

Ce lot est donc ce qui rend ce droit écrivable, et il doit le livrer avec l'écran :

- la capacité du STAFF porte sur les cohortes **où `niveau` est renseigné**, jamais sur `cohort` en général ;
- elle couvre **ouvrir une classe, la lire, et composer sa liste d'élèves** — c'est le métier de la scolarité ;
- elle ne couvre **pas** : supprimer une classe (destructeur, même raison qu'à `DELETE /organization/audience/:memberId`), désigner qui l'enseigne (c'est `class_teacher`, lot 4bis), rattacher un cours à la classe (c'est `COURSE_ENROLL`, l'équipe), ni son fil d'actualité et ses objectifs, qui sont pédagogiques ;
- **conséquence à ne pas manquer** : sans `niveau`, l'écran Classes est vide pour tout le monde. La migration ne remplit rien (les cohortes existantes n'ont pas de niveau à inventer), donc le lot doit livrer **le moyen d'en poser un** sur une cohorte existante, sans quoi la scolarité n'a aucune classe le jour de la livraison.

**L'égalité classe = cohorte a été réexaminée le 3 septembre 2026 et confirmée.** L'objection était sérieuse : une cohorte existe pour porter des cours, et le STAFF n'a rien sur un cours. Elle ne tient pas — l'inscription passe par la classe et la classe porte ses cours, ce qui est l'indirection voulue. Une table `classe` séparée reste écartée pour les deux raisons des §§ « La décision de fond » et « la cohorte dynamique » : elle dupliquerait l'appartenance (`class_student` et `cohort_member` à synchroniser), et `class_teacher` — le seul argument sérieux en sa faveur — est **déjà** une table à part, qu'une table `classe` ne ferait que rebrancher.

### 4.6 Les grilles de coefficients — **livrées le 4 septembre 2026**

Deux tables, dans le domaine `assessment`.

**`coefficient_grid`** — la grille nommée : `organization_id`, `name` (« CNC — filière MP », « Bourses internes »), `position`, horodatages d'usage. Unicité sur (`organization_id`, `name`). Pas de colonne `is_default`, pas de grille « officielle » : aucune n'est la vérité, et en désigner une inviterait à la traiter comme telle.

**`coefficient_grid_entry`** — le poids d'une matière dans une grille : `grid_id` (FK, cascade), `subject_id` (FK), `coefficient` (double précision, non nul). Unicité sur (`grid_id`, `subject_id`). Une matière **sans ligne** est exclue du calcul de cette grille — c'est ainsi qu'un barème de concours ignore les matières qu'il ne note pas, sans qu'on ait à saisir des zéros.

**Écriture sous `assessment:plan`** — la même paire ADMIN + STAFF que la planification d'épreuve. Pas de capacité neuve : une grille est un paramètre d'agrégation, pas un monde à part. Le consigner dans le commit, sinon la matrice paraîtra incomplète.

**L'ergonomie est la fonctionnalité**, pas un habillage. Le minimum utile en conseil de classe :

- éditer les coefficients **en place**, dans le tableau, sans page de formulaire ;
- **dupliquer une grille** pour en dériver une variante — c'est ainsi qu'on obtient « CNC — MP » à partir de « CNC — PSI » ;
- **basculer d'une grille à l'autre** depuis la page des moyennes, avec recalcul immédiat et aucune écriture ;
- **supprimer** une grille sans toucher à une seule note, puisqu'aucun classement n'est persisté (invariant 9).

Barre d'enregistrement par `Page.SettingsActions`, dernier enfant de `Page.Root`. Aucune chaîne en dur : `en.json`, puis `fr.json` à la main (`pnpm translate` ne fonctionne pas sur ce VPS).

### 4.7 L'harmonisation — **livrée le 4 septembre 2026**

Trois colonnes sur `assessment`, aucune table neuve.

| Colonne | Notes |
| --- | --- |
| `points_total` | double précision, non nul, **défaut 20** — le total réel du devoir : 107, 63, ce que le correcteur a fixé |
| `harmonized_min` | double précision, **nullable** — la cible basse sur 20 (05) |
| `harmonized_max` | double précision, **nullable** — la cible haute sur 20 (18) |

Les deux cibles vont **ensemble** : les deux nulles, ou les deux posées. Une seule des deux est un état incohérent, à refuser en validation, pas à rattraper au calcul.

**La migration ne remplit rien.** Les épreuves existantes prennent `points_total = 20` et deux cibles nulles — ce qui décrit exactement ce qu'elles sont : des notes déjà saisies sur 20, non harmonisées. Aucune donnée inventée, même doctrine qu'au §4.2.

**Le calcul**, pour une épreuve donnée et sur les seules copies dont la note n'est pas nulle :

- **Cibles posées** — affine sur les extrêmes observés : `harmonisée = min_cible + (brute − brute_min) × (max_cible − min_cible) / (brute_max − brute_min)`.
- **Cibles nulles** — pas d'harmonisation, simple mise à l'échelle : `harmonisée = brute × 20 / points_total`. C'est ce qui rend le comportement actuel un cas particulier du nouveau, et non une exception.
- **`brute_max == brute_min`** (toute la classe à la même note, ou une seule copie rendue) — l'affine est indéfinie. Retomber sur la mise à l'échelle, **jamais** sur une division par zéro ni sur un `NaN` glissé dans une moyenne. À tester explicitement.
- **Les absences (`value` nul) sont exclues des extrêmes** comme elles le sont des moyennes. Une absence n'est pas la note la plus basse.

**Ce qu'il faut déverrouiller ailleurs.** `MAX_ASSESSMENT_VALUE` cesse d'être une borne de validation : `ZReportResults` ne connaît pas le total de l'épreuve, donc la borne se vérifie **dans le service**, qui lit `points_total`, et non plus dans le schéma Zod. Côté grille de saisie, `toReportPayload` reçoit le total en paramètre. Garder la constante pour ce dont elle relève encore — l'échelle d'affichage sur 20 — et le dire dans le commit, sinon quelqu'un la rétablira comme borne.

**L'écran.** Sur le formulaire d'épreuve : un champ « total de points », et une paire « note la plus basse / la plus haute » laissée vide par défaut.

**Les cibles s'éditent après le report, pas à la création.** On ne juge la prestation de la classe qu'une fois les copies corrigées : au moment où l'épreuve est planifiée, le correcteur n'a rien pour choisir 05 et 18. Le formulaire d'épreuve doit donc rester ouvert à ces trois champs **après** la saisie des notes — `ZUpdateAssessment` les prend en optionnel, comme le reste. Un assistant qui n'accepterait les cibles qu'à la création rendrait l'harmonisation inutilisable, et c'est l'erreur d'ergonomie la plus facile à commettre ici.

Sur la grille de saisie : l'en-tête rappelle le total (`Noté sur 107`), et la borne de saisie le suit. Sur la vue des notes : brute, harmonisée, rang.

### Point d'arrêt 4

Éprouver dans l'application : créer deux matières, rattacher une épreuve existante, en créer une neuve, vérifier que la grille de report s'ouvre sur la classe et que les moyennes se lisent par matière — avec la moyenne de classe et le rang. Une épreuve laissée non rattachée doit rester lisible partout.

Puis l'harmonisation, sur un devoir réel : saisir un total de 107, reporter des notes brutes hors de 0–20, poser les cibles 05 et 18 **après le report**, et vérifier que **le classement au devoir est le même avant et après**. Vérifier aussi une épreuve laissée sans cibles, et une où toutes les copies ont la même note.

Puis la réclamation, qui est le vrai test de l'architecture : reprendre la meilleure copie du devoir et lui ajouter des points. Les notes harmonisées de **toute la classe** doivent se déplacer, la moyenne de matière suivre, et le rang au devoir rester cohérent. Si un nombre reste figé quelque part, c'est qu'il a été persisté — invariant 9.

Puis le conseil de classe, sur des données réelles : deux grilles de coefficients différentes sur la même classe doivent produire **deux classements différents**, sans qu'aucune note ni aucun rang par matière ne bouge. Si le classement par matière change en changeant de grille, l'invariant 8 est rompu.

Puis le trimestre : poser trois périodes, en tenter une quatrième qui chevauche la deuxième — refus attendu, avec un message qui dit laquelle. Déplacer le `held_on` d'une épreuve d'un trimestre à l'autre et vérifier que les deux moyennes se déplacent avec elle, sans qu'aucune donnée n'ait été rattachée à la main. Vérifier enfin qu'une épreuve datée hors de toute période reste lisible et signalée, jamais silencieusement absente.

## Lot 4bis — `class_teacher` — **livré le 4 septembre 2026**

La table qui donne un sens à « ses classes » : `(cohort_id, subject_id, profile_id)`, unique sur le triple, migration `0022`. Un professeur de langues y a plusieurs lignes ; deux professeurs se partageant une matière dans une classe, deux lignes aussi. Rien n'interdit ni n'exige l'un ou l'autre.

**L'écran** est une section de *Scolarité → Classes*, sous la liste des élèves : la matière, le professeur, son adresse, et le retrait. Un formulaire à deux sélecteurs ajoute une affectation.

Trois choses valent d'être relues :

- **Une capacité neuve, `class:teacher:assign` (ADMIN, STAFF).** `class:manage` excluait explicitement la désignation des enseignants, et l'exclusion est confirmée plutôt que levée : asseoir un élève ne décide de rien, nommer un professeur décide de **ce qu'il lira du registre**. La lecture des affectations, elle, reste sous `class:manage` — c'est une partie de la lecture de la classe.
- **Une route de vivier à part, `GET /cohort/classes/teaching-team`.** Le sélecteur ne pouvait pas lire `GET /organization/team` : le STAFF ne franchit pas `orgTeamMemberMiddleware` (invariant 2 du README), et cet invariant ne vaut pas d'être plié pour un sélecteur. Elle est déclarée **avant** `/:cohortId`, sinon la route paramétrée avale le segment littéral et le refuse comme uuid malformé — le même piège que le routeur des épreuves.
- **Deux refus, les mêmes que pour un élève.** Une matière d'une autre organisation répond 404 ; un profil qui n'est ni ADMIN ni TUTOR est refusé en 400. Staffer une classe n'est pas une porte d'entrée dans l'établissement, et ni un STAFF ni un élève n'enseigne. Rejouer une affectation n'échoue pas.

`subject_id` est conservé bien que la **portée de lecture soit la classe** et non le couple : il dit *ce qu'il y enseigne*, dont l'emploi du temps et le classeur ont besoin, et resserrer la portée plus tard ne serait qu'une clause `where`.

## Lot 4ter — La saisie au service, le professeur en lecture — **livré le 4 septembre 2026**

**Le geste.** Le correcteur remet ses copies au service, qui saisit. Le professeur ouvre l'épreuve, lit les notes de ses classes, et s'il voit une erreur il la signale au lieu de la corriger.

**Ce qui a été fait, dans cet ordre — et l'ordre comptait :**

1. **La lecture est scindée de l'écriture.** `assessment:read` (ADMIN, STAFF, TUTOR) remplace `ASSESSMENT_RESULT_WRITE` sur les neuf routes où celle-ci servait de laissez-passer en lecture. Faire l'étape 2 d'abord aurait rendu le registre **invisible** au professeur, sans qu'aucun test ne le dise.
2. **`ASSESSMENT_RESULT_WRITE` est passée à ADMIN + STAFF.** `POST /:assessmentId/results` est la seule route qui la garde encore.
3. **La portée du TUTOR vit dans le service** (`services/assessment/scope.ts`), jamais dans la matrice : `visibleCohortIdsForViewer` rend `null` pour qui agrège — l'absence de restriction, et non « aucune classe » — et l'ensemble de ses classes pour les autres. Liste, registre, bulletin, trombinoscope et notes d'une épreuve passent tous par là. Une épreuve hors de sa portée répond **404**, jamais 403.
4. **La grille de report est lisible sans être éditable** : le même écran, champs désactivés, la barre d'enregistrement absente plutôt que grisée — le geste n'est pas le sien, il n'est pas montré.
5. **Le fil de l'épreuve** (`assessment_message`, migration `0023`) porte la demande de rectification. Auteur pris dans la session, jamais dans la charge utile ; suppression réservée à l'auteur — 403 et non 404, car la ligne n'est un secret pour personne qui lit le fil.

Trois points à ne pas défaire :

- **Une épreuve sans classe est invisible au professeur, et visible à la scolarité.** Rien ne la lui rattache ; c'est le service qui peut la corriger en lui nommant ses classes.
- **Le bulletin coupe les notes avant de dériver la liste d'élèves.** Sans classe choisie, les élèves sortent des notes elles-mêmes : une liste non filtrée aurait nommé les élèves des autres classes dans la lecture générale d'un professeur.
- **Le fil n'a pas d'état.** Pas de « traité », pas d'accusé, pas de destinataire. Deux personnes qui ont l'épreuve ouverte échangent dessus ; y ajouter une file de travail serait un lot, et personne ne l'a demandé.

**Les tests** : 14 dans `ledger-read-scope.test.ts` — qui écrit, qui lit, ce que la portée cache, et le fil. Le test d'invariant du lot 1 n'affirmait rien sur l'écriture des notes ; il l'affirme maintenant, dans le sens neuf.

**Ce que ce lot ne fait pas.** Il ne touche ni à l'appel ni aux justificatifs : la présence se constate là où elle a lieu, elle reste au professeur (invariant 3). Et il ne dit nulle part au professeur **quelles** classes il tient : il l'apprend en ne voyant que les leurs.

**Deux trous rebouchés le même jour, et le second vaut la leçon.**

- `canAccessScolarite` valait « planifie **ou** reporte **ou** agrège ». C'était le même ensemble de personnes depuis le lot 1 — jusqu'à ce que le TUTOR perde `assessment:result:write`. Cette formule lui a alors retiré **toute la section**, y compris l'écran pour lequel la capacité de lecture venait d'être scindée. Une garde qui énumère des capacités d'écriture pour répondre à une question de lecture est fausse le jour où l'une des deux bouge ; elle demande désormais `assessment:read`, et rien d'autre.
- Les filtres par classe lisaient la liste **des cohortes de l'organisation** (`GET /cohort`), ouverte à tout membre. Un professeur s'y serait vu proposer les classes qu'il ne tient pas, et le bulletin lui aurait répondu 404 sur son propre choix. `GET /assessment/classes` rend les classes **du registre**, dans la portée du lecteur : toutes pour la scolarité, les siennes pour lui. Un filtre qui propose ce qu'il ne peut pas montrer est pire qu'un filtre plus court.

## Lot 5 — L'emploi du temps

### 5.1 La décision de récurrence — **renversée le 4 septembre 2026**

Le premier arbitrage retenait le **modèle A** : des séances concrètes uniquement, l'emploi du temps *étant* l'ensemble des séances, une action « dupliquer la semaine » pour l'ergonomie. Il a été livré ainsi le 4 septembre.

**Il est renversé le même jour, par Sadik, et il faut dire comment il avait été pris.** Le modèle A a été choisi en *rédigeant ce plan* le 2 septembre (commit `37d28b6`, dont le corps le reconnaît : « trois décisions sont **argumentées plutôt que posées** ») — c'est-à-dire par l'agent, présenté ensuite comme acquis, sans que personne ne soit consulté. L'objection tient en une phrase et elle est juste : **un emploi du temps est récurrent par nature**. Le geste réel n'est pas « je pose 240 séances », c'est « le lundi 8 h–10 h, maths, MPSI 1, salle B12, jusqu'aux vacances de février ». Un produit qui oblige à répéter ce geste à la souris demande à son utilisateur de faire le travail que la machine devait faire.

**Ce qui est retenu, et qui n'est ni A ni B tout à fait : la règle engendre, elle ne gouverne pas.**

- une table `seance_rule` porte la règle (RRULE de la RFC 5545) ;
- le service **matérialise** des lignes `seance`, et ce sont elles qui existent ;
- une occurrence se déplace, s'annule ou change de salle **sur sa ligne**, sans toucher la règle ;
- les exceptions sont celles de la norme : `EXDATE` pour « supprimer cette occurrence », `UNTIL` pour « celle-ci et les suivantes ».

**Pourquoi matérialiser plutôt que déplier à l'affichage.** L'appel du lot 6 accroche `seance_attendance` à une séance ; un justificatif, un remplacement, une note de colle pointent la même ligne. Une occurrence calculée dans le navigateur n'a **pas d'identité** : on ne peut ni faire l'appel dessus, ni l'annuler, ni la retrouver le lendemain. C'est ce qui explique qu'un calendrier « qui gère RRULE nativement » ne résolve pas notre problème : il dessine une règle, là où il nous faut des lignes.

Ce que le modèle A avait de juste est donc conservé — les exceptions vivent dans les lignes, pas dans un moteur de règles — et ce qu'il avait de faux est corrigé : le geste d'auteur redevient récurrent.

### 5.2 Le fuseau, avant les tables — une contrainte mesurée, pas supposée

**Une séance n'est pas un instant, c'est une heure murale.** « Lundi 8 h » veut dire 8 h à l'horloge du couloir, quel que soit le décalage en vigueur ce jour-là. Cette distinction, ordinairement théorique, est ici datée et chiffrée :

- le **décret n° 2.26.530** (Bulletin officiel du 29 juin 2026) abroge le régime GMT+1 permanent de 2018 et ramène le Maroc au **GMT le 20 septembre 2026 à 2 h** ;
- mesuré le 4 septembre 2026 sur cette machine, pour le 25 septembre 2026 : l'hôte Ubuntu (`tzdata 2026c`) répond `+0000`, **correct** ; notre conteneur (`node:20.19.3-slim`, ICU 77.1) répond `+0100`, **faux** ; `node:20-slim` (20.20.2) et `node:22-slim` (22.23.2), tous deux en ICU 78.2, sont faux également ; seul `node:24-slim` (24.20.0, **ICU 78.3**) est correct ;
- `ICU_TIMEZONE_FILES_DIR=/usr/share/zoneinfo` ne corrige rien : ICU veut son format binaire, pas celui de glibc ;
- **Node 20 est en fin de vie depuis le 30 avril 2026** et ne recevra donc jamais ICU 78.3. Le dépôt y est épinglé (`.nvmrc`, `FROM node:20.19.3-slim`), et l'amont `classroomio` aussi — qui a tenté Node 22.12 le 7 septembre 2025 (`11a65783`) et l'a défait le jour même (`733e24ae`), sans un mot d'explication.

**Conséquence, et elle vaut même sur un runtime à jour** : la règle et la séance stockent une **heure murale** et le **fuseau de l'établissement**, jamais un instant calculé à l'écriture. Le Maroc a changé de régime en 2018, puis en 2026 ; rien n'interdit un troisième décret, et un emploi du temps stocké en instants devrait être recalculé à chaque fois.

**La montée de version du runtime reste nécessaire** — pour les courriels, les échéances et tout affichage de date calculé côté serveur — mais c'est un lot à part, et l'emploi du temps ne doit pas l'attendre.

### 5.3 Les tables

**`seance_rule`** : `organization_id`, `cohort_id`, `subject_id`, `teacher_profile_id` (nullable), `room`, `starts_local` / `ends_local` (heure murale, `time`), `timezone`, `rrule` (chaîne RFC 5545), `exdates` (tableau de jours exclus), `until_date`, horodatages d'usage.

**`seance`** garde tout ce qu'elle a, et gagne :

- `rule_id`, nullable — une séance posée à la main n'en a pas ;
- `is_detached`, faux par défaut — une occurrence que quelqu'un a déplacée, annulée ou modifiée. **La régénération ne réécrit que les occurrences futures non détachées** ; sans cette colonne, modifier une règle ressusciterait les séances annulées, et c'est le genre de bogue qu'on ne voit qu'en production ;
- `starts_local`, `ends_local`, `timezone` — l'heure murale fait foi, l'instant en est dérivé.

### 5.4 L'expansion — portée, pas inventée

`rrule` (2.8.1, **BSD-3-Clause**, une seule dépendance réelle) côté API, et **la ruse d'azprose** (`src/calendar/recurrence.ts` du dépôt `texbouja/azprose`) : encoder les composantes locales dans un `Date` UTC — `Date.UTC(2026, 1, 5, 8, 0, 0)` pour un « 8 h » local —, laisser `rrule` faire son arithmétique UTC, puis décoder par `getUTC*`. L'heure murale ne dérive jamais d'une heure au passage d'un changement de régime, **et l'expansion ne demande jamais au système quel est le décalage** : le tzdata périmé du conteneur devient sans effet.

Ce qui évite `luxon` (4,6 Mo), que `rrule` réclame dès qu'on lui passe un `tzid`. Le sous-ensemble à couvrir est celui d'azprose : `FREQ`, `INTERVAL`, `BYDAY`, `COUNT`, `UNTIL`, plus `EXDATE` — il suffit à un emploi du temps de prépa.

### 5.5 Les écrans — EventCalendar

`@event-calendar/core` (MIT **intégral**, sans palier payant, composant Svelte 5 compilé avec notre propre runtime — aucun second moteur dans le graphe SSR) remplace la grille faite à la main. Il apporte ce qu'aucune modale ne donne : poser une séance en la dessinant, la déplacer, la redimensionner, et les vues par ressource — une colonne par classe ou par salle.

**Le choix a été arbitré contre Schedule-X** : sa branche v3, seule à offrir le glisser-déposer gratuitement, est figée au 14 janvier 2026 sans successeur libre, et son cœur embarque preact. EventCalendar est par ailleurs déjà en service dans `texbouja/azprose`, avec `rrule` et le modèle EXDATE/UNTIL — les deux projets partagent donc la même pile, et le module d'expansion se porte au lieu de se réinventer.

**Ce que l'écran doit dire, et que la bibliothèque ne dira pas à notre place** : devant une occurrence issue d'une règle, toute modification demande **« cette séance » ou « toute la série »**. C'est la seule question d'interface que la récurrence ajoute, et elle ne doit jamais être devinée.

### 5.6 Ce qui est refait du lot 5 déjà livré

Livré le 4 septembre (`7c2ae56`, `d612704`) et **conservé** : la table `seance`, la capacité `timetable:write`, les routes de lecture et d'écriture unitaire, la portée de lecture (ses classes, plus les heures où l'on est soi-même devant), les gardes et leurs tests.

**Remplacé** : la grille faite à la main et ses utilitaires de placement ; l'action « dupliquer cette semaine », que la règle rend inutile. **Ajouté** : `seance_rule`, l'expansion, la matérialisation, la régénération, et les colonnes d'heure murale sur `seance`.

### Point d'arrêt 5

Poser une règle réelle — « lundi 8 h–10 h, maths, MPSI 1, salle B12, jusqu'au 30 juin » — et vérifier que les séances existent en base, une par semaine.

Puis les exceptions : déplacer une occurrence d'un jour, en annuler une autre, puis **modifier la règle** et vérifier que ni l'une ni l'autre ne revient à sa place d'origine.

Puis le fuseau, qui est le vrai test : poser une règle traversant le **20 septembre 2026** et vérifier que les séances d'octobre sont bien à 8 h locales, et non à 9 h. Le même essai sur une machine dont le tzdata est périmé doit donner le même résultat.

Puis la lecture en professeur : la même semaine, en lecture seule, ses classes et ses heures.


## Lot 5bis — Les groupes, la co-animation, et une grille par classe — **livré le 5 septembre 2026**

Trois besoins remontés le 5 septembre 2026, en éprouvant le lot 5 sur un emploi du temps réel. Les deux premiers commandent l'appel du lot 6 ; le troisième ne touche à aucune table.

### 5bis.1 La grille n'est pas un objet

Un emploi du temps affiché toutes classes confondues devient illisible dès la troisième classe. La correction est une grille **par classe**, et l'arbitrage porte sur ce qu'est une grille.

**Elle n'est pas une entité, et il n'y aura pas de table.** Une grille est la lecture des séances d'une classe sur une semaine : elle ne porte aucune donnée qui lui soit propre. Créer d'office autant de lignes que de classes obligerait à les tenir en accord — à la création d'une classe, à sa suppression, à son renommage — pour n'ajouter aucune information. La classe **est** la grille.

Ce qui reste à décider, c'est ce que l'utilisateur voit à l'ouverture, et cela relève de la préférence d'affichage, pas du domaine : **quelles classes sont affichées se retient dans le navigateur**, jamais en base. Rien ne se perd si la préférence disparaît — la classe suivante se recoche en un clic.

**Conséquence sur la modale : le champ Classe disparaît.** La grille sur laquelle on trace dit déjà de quelle classe il s'agit, et un champ qui répète le contexte est un champ qu'on remplit de travers.

### 5bis.2 Le groupe, subdivision d'une classe

Une prépa ne travaille pas toujours en classe entière. Deux formes, et l'appel se fait sur le groupe dans les deux cas :

- **Le groupe de TP** — la classe coupée en deux ; deux séances au même moment, chacune avec son professeur et sa salle.
- **Le groupe de colle** — un trinôme le plus souvent, un binôme ou un quatuor selon l'effectif.

**Table `class_group`** (`cohort_id`, `kind` — `TP` ou `COLLE` —, `name`, `position`) et **`class_group_member`** (`class_group_id`, `profile_id`), unicité sur la paire.

**Cela crée une seconde appartenance, et l'invariant 5 l'interdisait — voici pourquoi il tient encore.** Ce que l'invariant refuse, c'est une seconde appartenance *à l'établissement* : un groupe fabriqué pour viser un public, qu'il faudrait synchroniser avec `cohort_member`. Un groupe de classe est autre chose : il n'existe **que** comme subdivision d'une classe, ses membres doivent être membres de cette classe, il disparaît avec elle, et aucune ligne `groupmember` n'est écrite. `cohort_member` reste la seule appartenance qui dise qui est élève de l'établissement ; `class_group_member` dit seulement comment cette classe se découpe.

Un élève appartient à **au plus un groupe par classe et par nature** : un groupe de TP, un groupe de colle. Rien n'oblige à ce qu'il en ait un.

**`seance.group_id`, nullable.** Une séance vise la classe entière, ou un groupe. Un TP en deux groupes est donc **deux séances au même moment**, chacune nommant son groupe, son professeur et sa salle — ce que le modèle écrit déjà ; le groupe est ce qui rendra l'appel juste, sans quoi chaque séance ouvrirait la classe entière.

### 5bis.3 Deux professeurs sur une séance

Le TIPE se tient à deux professeurs — mathématiques et physique, par exemple — dans une seule salle : il n'y a pas de cours, les enseignants assistent les élèves un par un dans leur recherche.

**Tables de liaison `seance_teacher` et `seance_rule_teacher`**, remplaçant `teacher_profile_id` sur les deux tables. Une colonne unique doublée d'une seconde (`co_teacher_profile_id`) tiendrait un temps, puis mentirait au premier trio ; et garder les deux sources — la colonne *et* la liaison — donnerait deux réponses à « qui enseigne cette heure ». La migration reporte la colonne existante dans la liaison, puis la retire.

L'écran garde un cas simple lisible : un professeur par défaut, un bouton pour en ajouter un second.

### Ce que la livraison a ajouté au plan

Trois décisions prises en écrivant, qui n'étaient pas dans le plan et qui le méritent :

- **`seance_rule.group_id` autant que `seance.group_id`.** Le plan ne nommait que la séance ; sans la colonne sur la règle, régénérer une récurrence de TP rendrait des séances de classe entière.
- **La garde de réplique tient compte du groupe.** Deux TP au même moment, même matière et même salle mais groupes différents ne sont pas un double clic — c'est la forme normale d'un TP dédoublé. Sans cette ligne, la seconde moitié de la classe était refusée par la garde posée au lot 5.
- **« Au plus un groupe par nature » se tient à l'écriture**, pas dans un index. Inscrire un élève dans un groupe de TP le retire des autres groupes de TP de la même classe, dans la même transaction : la règle devient impossible à enfreindre au lieu d'être refusée après coup, et l'écran n'a pas à demander de défaire d'abord. Un index unique aurait exigé de recopier la classe et la nature dans `class_group_member`, c'est-à-dire deux colonnes à tenir en accord pour n'ajouter aucune information.

Et un piège de migration, évité de justesse : **le report des lignes existantes vient avant la suppression des colonnes**. `drizzle-kit` produit le `DROP COLUMN` seul ; une migration qui laisse tomber `teacher_profile_id` d'abord efface qui enseignait, sans rien dire et sans retour possible.

### Point d'arrêt 5bis

Découper une classe en deux groupes de TP, poser deux séances au même moment avec deux salles, et vérifier que chacune ne montre que son groupe. Constituer des trinômes de colle et vérifier qu'un élève n'a qu'un groupe par nature. Poser un TIPE à deux professeurs, et vérifier qu'il apparaît dans l'emploi du temps de chacun d'eux.

## Lot 6 — L'appel et les justificatifs

**Révision du 5 septembre 2026** : ce lot ne couvre plus que les **séances**. L'appel des colles part avec elles au lot 9 — un trinôme tourne, donc aucune séance ne le nomme et `seance_attendance` n'a rien à en dire. Les groupes de TP, eux, restent dans le périmètre : ils sont stables et une séance les nomme.

### 6.1 La table `seance_attendance`

Deux volets qui ne se recouvrent pas.

**Ce que le professeur constate**, en séance : `seance_id`, `profile_id` (l'élève), `status`, `recorded_by_profile_id`, `recorded_at`.

**Ce que la scolarité régularise**, plus tard : `is_justified` (booléen, faux par défaut), `justification_reason` (texte — le type de justificatif), `justified_by_profile_id`, `justified_at`.

**`status` vaut `present` ou `absent`. Deux valeurs, pas quatre.**

- **Pas de `excused`** — c'était l'erreur de la première rédaction, et elle vient de loin : `excused` mélange un constat et une décision. Le professeur ne sait pas, à 8 h, si l'absence sera justifiée ; le certificat arrive le surlendemain, chez quelqu'un d'autre. Garder `excused` donnerait **deux manières de dire la même chose** — un statut posé à l'appel et un booléen posé à la régularisation — qui divergeraient dès la première correction, sans qu'aucune ne fasse autorité. Le constat et l'excuse sont deux actes, deux auteurs, deux moments : deux colonnes.
- **Pas de `late` non plus, et pas de `minutes_late`.** Tranché le 2 septembre 2026 au soir : **le retard n'existe pas comme état**. La règle de l'établissement est matérielle — passé un délai, l'accès à la salle est refusé — donc un retardataire est **dans la salle** (il n'y a rien à consigner) ou **dehors**, et il est alors absent, comme les autres absents. Consigner des minutes de retard ferait relever au professeur une donnée que la règle a déjà tranchée à la porte, et lui demanderait un chronomètre : c'est la règle des minutes, appliquée à la colonne d'une table.

C'est aussi ce qui rend le bulletin calculable sans ambiguïté : absences justifiées = `status = 'absent' AND is_justified`, non justifiées = `status = 'absent' AND NOT is_justified`. Aucune requête n'a à arbitrer entre deux sources, et **la question « les retards figurent-ils au bulletin » ne se pose plus** — il n'y a pas de retard à publier.

La voie de croissance existe si un centre change de règle d'accès : ajouter une valeur au statut est une migration d'enum. Ne pas la préparer, et surtout **ne pas garder une colonne `minutes_late` vide** en prévision — une colonne toujours nulle finit par être remplie au hasard par le premier écran qui la voit.

**Ce que la récurrence du lot 5 lui garantit, et qu'il faut lire ici** : l'appel s'accroche à une **ligne** `seance`, jamais à une occurrence calculée. C'est la raison pour laquelle la règle matérialise au lieu de déplier à l'affichage (§ 5.1) ; ce lot n'a donc rien à savoir de `seance_rule`, et **aucune de ses requêtes ne doit la joindre**. Une séance issue d'une règle et une séance posée à la main portent le même appel.

Unicité sur (`seance_id`, `profile_id`) — rejouer un appel corrige, il ne duplique pas. C'est le comportement déjà retenu pour le report des notes ; s'en tenir au même contrat.

**La justification reste des colonnes, pas une table.** Une table `absence_justification` se justifierait si un document couvrait plusieurs absences — ce qui arrive. Mais tant qu'aucun fichier n'est stocké, une table de liaison n'ajouterait qu'un niveau d'indirection. Voie de croissance à noter dans le commit, pas à ouvrir.

### 6.2 Les capacités

`ATTENDANCE_MARK` (ADMIN, TUTOR) et `ATTENDANCE_JUSTIFY` (ADMIN, STAFF). Invariants 3 et 4.

### 6.3 Les écrans

**Deux métiers, deux écrans, et ils ne se ressemblent pas.** Le professeur travaille **séance par séance**, debout, en trente secondes. La scolarité travaille **par personne et par période**, assise, en croisant des dates. Servir les deux avec le même tableau filtrable donnerait un écran médiocre pour chacun.

**L'appel — le professeur.** Il ouvre sa séance, la classe s'affiche en liste, tout le monde présent par défaut, on marque les exceptions et on valide en une fois. Aucune notion de justification n'apparaît ici : ce n'est pas son acte, et l'afficher l'inviterait à trancher ce qu'il ne sait pas encore. Cet écran doit se tenir sur un téléphone — l'appel se fait debout, en début d'heure.

**La vue globale — la scolarité.** Toutes les absences de l'organisation, avec des filtres **par trimestre — ou par dates libres à l'intérieur —, par classe et par élève**. Sur chaque ligne, les deux champs de régularisation : la **case « justifiée »** et le **texte du type de justificatif** (certificat médical, courrier des parents…). C'est l'écran de travail quotidien du STAFF, celui où arrive le certificat qu'on vient de déposer à l'accueil.

**Le dossier d'un élève** : la même chose, resserrée sur une personne — ses absences, leur état, ses justificatifs. C'est la vue qu'on ouvre quand une famille appelle.

**Le récapitulatif par classe** : par élève, le nombre d'absences **non justifiées** sur la période, trié par décroissance. C'est la ligne du tableau de l'introduction dont tout le module dépend — la construire en dernier mais ne pas la sacrifier si le lot déborde. Sans elle, on a livré un cahier d'appel, pas un outil de scolarité.

Les trois derniers écrans lisent la même agrégation bornée par des dates ; ce sont trois entrées dans une même donnée, pas trois calculs. C'est aussi celle que le bulletin reprendra.

### Point d'arrêt 6

Faire un appel réel en TUTOR, régulariser en STAFF, vérifier qu'un TUTOR ne peut pas justifier et qu'un STAFF ne peut pas marquer. Lire le récapitulatif et vérifier qu'il désigne bien l'élève le plus absent.

Puis la lecture qui ira au bulletin : sur un trimestre et une classe, les deux comptes — justifiées et non justifiées — doivent être **séparés et exacts**, et justifier une absence doit faire basculer l'unité d'un compte à l'autre sans changer le total. Vérifier enfin que l'assiduité de leçon d'un cours n'a **aucun effet** sur ces chiffres : ouvrir une leçon ne rend personne présent en séance.

## Lot 7 — L'API du bulletin

**Aucun écran, aucun PDF, aucune maquette.** Le bulletin comme document attend une décision de mise en page et une décision sur le gel, et aucune des deux n'est prise. Ce lot livre la **lecture** : le jour où la maquette est arbitrée, il ne reste qu'à dessiner.

C'est aussi le meilleur moment pour l'écrire — les deux sources sont fraîches, et une lecture qui compose les moyennes du lot 4 avec les absences du lot 6 est le seul test qui prouve que les deux modules s'accordent.

### 7.1 Ce que la lecture rend

Une route, un type, sous la capacité `assessment:aggregate` (ADMIN et STAFF). Pour **une classe et un trimestre**, un objet par élève :

- **une ligne par matière** : la moyenne de l'élève sur les notes **harmonisées** du trimestre, pondérée par le seul `assessment.coefficient` ; la **moyenne de la classe** dans cette matière ; le **rang** de l'élève dans cette matière ;
- **deux comptes d'absences** sur le trimestre : justifiées et non justifiées, **séparés** ;
- **rien d'autre.** Ni moyenne générale, ni coefficient de matière, ni total d'absences additionné, ni appréciation. Les trois premiers sont des décisions déjà prises (les deux natures de coefficient, invariant 8) ; la quatrième n'existe nulle part en base et ne s'invente pas ici.

Une matière **sans aucune note** sur le trimestre rend une ligne **vide**, pas une ligne à zéro. C'est la même règle que l'absence exclue du numérateur et du dénominateur : ne pas savoir n'est pas valoir zéro.

### 7.2 Ce que la lecture n'écrit pas

**Rien.** Pas de table `bulletin`, pas de colonne d'horodatage d'édition, pas de cache. Tout se recalcule à l'appel — invariant 9.

Le **gel** reste la question ouverte, et elle appartient au document, pas à l'API : figer un bulletin, ce sera prendre une empreinte de cette lecture et la ranger quelque part, pas ajouter une colonne aujourd'hui. Écrire l'API comme une fonction pure des données à l'instant de l'appel est précisément ce qui laisse les deux voies ouvertes.

### 7.3 La chaîne habituelle

Validation → requêtes → service → route → enregistrement → build → types front. La route est en lecture seule ; le service compose les agrégations existantes des domaines `assessment` et `attendance-seance` **sans les joindre en SQL** : deux lectures, une composition en mémoire. L'invariant 1 tient — le domaine de séance ne joint toujours pas le numérique, et le domaine du registre ne joint pas les séances.

Les types front sont posés même sans écran : c'est ce qui rend le lot vérifiable et ce qui évitera, le jour de la maquette, de redécouvrir la forme des données.

### Point d'arrêt 7

Éprouver sur des données réelles : un élève d'une classe, un trimestre, la lecture complète. Comparer chaque ligne à ce que la page des moyennes affiche pour la même matière et le même trimestre — **les deux doivent dire exactement le même nombre**. Une divergence ici signifie que deux calculs coexistent, et il faut en supprimer un.

Puis les cas qui font les vrais bulletins : un élève arrivé en cours de trimestre, une matière sans note, un élève sans aucune absence, et une épreuve datée hors trimestre qui ne doit apparaître nulle part.

## Lot 8 — La table d'anonymat

La plateforme prend le rôle du tableur, et rien de plus. **Aucun matériel n'est en jeu** : l'impression des étiquettes, la liseuse portable et l'application intranet du centre restent où elles sont. C'est ce qui rend ce lot possible alors que la chaîne entière avait été écartée le 2 septembre.

**Le geste, tel que le service le fait aujourd'hui.** Avant l'épreuve, il tient une feuille de calcul : identifiant de l'élève, nom, prénom, identifiant du devoir, **code d'anonymat** — un nombre libre, sans lien avec l'élève — et **numéro de la salle**. Après correction, cette feuille sert à rendre son nom à chaque copie.

**Ce que la plateforme y gagne, et pourquoi ce n'est pas un confort.** Les trois premières colonnes, elle les tient déjà : ce sont les élèves des classes visées par l'épreuve. Les retaper dans un tableur, c'est tenir deux fois la même liste, et en tenir une qui vieillit — un élève inscrit après coup n'y est pas. La feuille devient une **table** (`assessment_id`, `profile_id`, code, salle), unique sur la paire épreuve/code comme sur la paire épreuve/élève, engendrée depuis les classes visées.

**Ce que cela ouvre pour la saisie**, et qui est le vrai gain : le service saisit **par code** au lieu de saisir par nom, dans l'ordre du paquet de copies qu'il a sous la main, et c'est la plateforme qui lève l'anonymat en écrivant la note sur le bon élève. C'est exactement le travail que la feuille de calcul fait, avec l'erreur de recopie en moins.

**Points à trancher à l'ouverture du lot :**

- **Qui engendre le code.** La plateforme (un tirage sans collision par épreuve) ou l'application intranet, la plateforme important alors ce qu'elle reçoit. La réponse décide s'il faut un import, un export, ou les deux.
- **La salle**, ici, est un texte libre — comme au lot 5, et pour la même raison.
- **La durée de vie de la table.** Une fois l'anonymat levé et les notes saisies, la table est-elle conservée comme pièce du registre, ou effacée ? Elle relie un élève à un code : la garder est une trace, l'effacer est une hygiène.

**Ce que ce lot ne fait pas** : ni impression, ni code-barres, ni lecture optique, ni dépôt de copie. Il produit et lit une table, et sait l'exporter dans le format que la chaîne existante attend.

---

## Lot 9 — Le colloscope

Ouvert le 5 septembre 2026 par le point d'arrêt 5bis. **À ne pas commencer sans avoir lu `https://github.com/texbouja/azprose`**, qui porte déjà la chaîne complète : import des colloscopes, fiches d'élèves, évaluation par les professeurs. Le plan de ce lot se rédige à partir de ce code, pas à partir d'une supposition sur ce qu'est une colle.

Ce que le point d'arrêt 5bis a établi, et qui tient quoi qu'il arrive :

- **La colle n'est pas une séance** (§ La septième décision de fond). Tables, grille et section du tableau de bord lui appartiennent.
- **Les groupes tournent.** Ce qui se fixe sur un créneau, c'est le colleur ; le trinôme qu'il reçoit change d'un tour à l'autre. Le modèle doit donc porter une notion de **rotation**, absente partout ailleurs dans ce plan.
- **Plus de trois colleurs peuvent tenir le même créneau**, chacun dans sa salle. Aucune borne du lot 5bis ne s'applique.
- Les groupes de colle de `class_group` restent le point de départ : ils disent qui compose les trinômes, la rotation dit qui passe quand et avec qui.

Questions ouvertes, à trancher avec la spécification et non seules : la maille de la rotation (semaine, quinzaine, tour de colle), la place du programme de colle, et si l'évaluation d'une colle rejoint le registre de notation du lot 2 ou reste à part.

### Point d'arrêt 9

À définir en écrivant le lot.

---

## Lot 10 — Les pièces jointes d'une séance

Un professeur dépose un sujet, un corrigé, un lien ; les élèves de la séance y accèdent ensuite. Ouvert le 6 septembre 2026.

### 10.1 Ce qui existe déjà, et qu'on ne réécrit pas

Rien de neuf n'est nécessaire côté stockage : la table `assets` porte les fichiers du produit (clé de stockage, type MIME, taille, somme de contrôle), le téléversement se fait **par URL présignée** (`routes/course/presign.ts`) — le navigateur envoie directement au stockage objet, l'API ne sert que d'huissier —, les plafonds sont réglés par type (`UPLOAD_MAX_DOCUMENT_MB` et ses voisins), et `AttachmentList` sait déjà afficher, réordonner, télécharger et supprimer.

### 10.2 La contrainte qui décide de la forme : une séance générée est jetable

**À lire avant d'écrire une ligne.** Éditer une règle appelle `deleteRuleSeancesFrom` : toutes les occurrences futures **non détachées** sont supprimées puis réécrites avec de nouveaux identifiants. Un fichier attaché à l'identifiant d'une séance disparaîtrait donc le jour où quelqu'un corrige la salle du créneau — silencieusement, et sans que personne fasse le lien entre les deux gestes.

La réponse est déjà dans le modèle : **attacher un document détache la séance**. C'est exactement ce que `is_detached` veut dire — « quelqu'un a décidé quelque chose pour ce jour-là, la régénération ne doit pas le défaire ». Déposer un sujet de TP sur le lundi 14 est une décision de ce genre, au même titre que changer la salle.

**Une pièce jointe ne concerne qu'une date, et rien d'autre.** Le sujet déposé sur le lundi 14 n'apparaît pas le lundi 21 ; les occurrences suivantes du créneau ne le voient pas, ne l'héritent pas, et ne sont pas modifiées. Il n'y a pas de « pièce jointe du créneau » — l'objet attaché est une séance, c'est-à-dire une heure d'un jour donné.

**Et il faut en dire la contrepartie**, parce qu'elle est réelle : détacher une séance la soustrait aux régénérations *à venir*. Si la scolarité déplace ensuite le créneau de 8 h à 9 h, le lundi 14 — celui qui porte le document — **reste à 8 h** pendant que ses voisins bougent. Ce n'est pas un contournement mais une conséquence inévitable : toute solution qui conserve la pièce jointe conserve aussi la ligne qui la porte. Le geste doit donc se voir à l'écran, et non se produire en douce.

### 10.3 La table

`seance_attachment(id, seance_id, kind, asset_id, url, title, position, created_by_profile_id, created_at)`.

Une table et non un tableau `jsonb` comme `lesson.documents` : la clé étrangère vers `assets` fait qu'un fichier supprimé ne laisse pas une ligne qui pointe dans le vide. `kind` distingue `file` de `link` — un lien vers une vidéo ou un sujet en ligne est le cas le plus fréquent et ne coûte aucun stockage.

### 10.4 La portée : qui voit

La séance porte déjà `group_id`. Un document déposé sur un TP du groupe A ne s'ouvre qu'au groupe A ; sur une séance de classe entière, à toute la classe. La portée existe donc, il suffit de la lire — et c'est une raison de plus d'attacher à **la séance** et non au créneau.

### 10.5 Qui dépose

Le professeur de la séance, et la scolarité. Le plan dit que le professeur est en lecture seule sur les **notes** ; déposer un sujet est son geste, pas celui du service, et le lui refuser viderait la fonctionnalité de son sens.

### 10.6 Ce que ce lot ne fait pas

**Pas de date de visibilité.** Un corrigé qui s'ouvrirait « à 18 h » demanderait un automate, et le cadrage dit l'inverse : la livraison se fait **par intention du professeur**, jamais à l'heure dite. Un corrigé se dépose quand il doit être lu.

### Point d'arrêt 10

Déposer un fichier et un lien sur une séance, vérifier qu'un élève de la classe les voit, qu'un élève d'une autre classe ne les voit pas, et — le point qui compte — **modifier la règle du créneau et vérifier que la pièce jointe est toujours là**.

---

## Lot 11 — Le journal de bord

Un cahier de suivi des activités en classe, tenu par chaque professeur, lu par l'administration. Ouvert le 6 septembre 2026.

### 11.1 L'ancre : la séance

Une entrée se rattache à une séance, et non à un couple date + classe. La séance donne le jour, la classe, la matière, le groupe et le professeur sans qu'on ait à les redemander — et c'est déjà ce que le professeur a sous les yeux quand il écrit.

**Même contrainte qu'au lot 10, même réponse** : écrire dans le journal détache la séance. Un cahier de textes que la correction d'une salle efface ne serait pas un cahier de textes.

### 11.2 L'éditeur : TipTap, et pourquoi malgré le rapport

`prd/rendu-markdown-azprose/` propose de retirer TipTap et KaTeX du produit. **Ce lot s'écrit tout de même en TipTap**, décision du 6 septembre 2026, pour deux raisons :

- le motif du rapport est le **coût pour l'élève** — ~1,2 Mo de KaTeX chargés dans le navigateur d'un lycéen. Le journal n'est lu que par son auteur et par l'administration ; l'argument ne porte pas sur cette surface ;
- le patron existe déjà et fonctionne : les **remarques de leçon** (`features/course/components/lesson/note/note.svelte`) — `TextEditor` en écriture, `SafeHtmlContent` en lecture. Reconstruire ce chemin sur un moteur qui n'est pas encore choisi coûterait plus que la migration elle-même.

La migration se fera quand le rapport sera devenu un plan et la nouvelle architecture construite ; le journal suivra alors le même chemin que les leçons.

### 11.3 La table

`seance_journal(id, seance_id, author_profile_id, content, created_at, updated_at)`, une entrée par séance et par auteur — la co-animation existe, et deux professeurs sur un TIPE peuvent chacun tenir la leur.

`content` porte ce que l'auteur a écrit et rien d'autre : ni classe recopiée, ni nom d'auteur, ni date en toutes lettres. Ce sont des jointures, pas du contenu.

### 11.4 L'écran de l'administration

Une **timeline par jour**, filtrable par date, par professeur et par classe. Lecture seule : l'administration lit le cahier, elle ne l'écrit pas, et rien dans l'écran ne doit laisser croire le contraire.

Trois choix à faire à l'exécution, notés ici pour ne pas être pris à la légère :

- **La maille du défilement.** Un jour par section, les entrées dedans, ordonnées par heure de séance — pas par heure de rédaction : c'est le déroulé de la classe qu'on lit, pas celui du clavier.
- **Ce qu'une ligne montre repliée.** L'heure, la classe, la matière, le professeur, et les premiers mots. Le contenu complet se déplie.
- **L'absence se voit.** Une séance passée sans entrée est une information — c'est même la principale que l'administration cherche. La timeline doit pouvoir montrer les trous, pas seulement ce qui a été écrit.

### 11.5 Capacités

Écrire : le professeur, sur ses propres séances. Lire tout : `ADMIN`. La scolarité — à trancher : elle voit les notes et l'assiduité, mais le cahier de textes est un autre registre.

### Point d'arrêt 11

Écrire une entrée depuis deux comptes professeurs différents, sur deux classes, vérifier que chacun ne voit que les siennes, que l'administrateur voit les deux dans sa timeline, et que le filtre par classe et par professeur donne bien ce qu'il annonce.

---

## Vérification, à chaque point d'arrêt

Identique au README : constructions API et dashboard, tests API, `format:check`, avec `NODE_OPTIONS` posé. Ne rien committer si une étape échoue.

Et une exigence de plus, née de ce chantier-ci : **aucun lot n'est clos sur des tests verts seuls.** Chaque point d'arrêt s'éprouve dans l'application déployée, avec les rôles concernés. Les trois défauts que ce plan répare étaient tous invisibles en test et évidents à l'écran.

## Pièges connus

Ceux du README restent valables — le rôle en session mis en cache une heure, les barrels de `@cio/db`, un seul `vi.mock` par spécificateur, les erreurs avalées côté dashboard, traductions avant formatage avant staging. S'y ajoutent :

- **`pnpm translate` ne fonctionne pas sur le VPS** : la clé RapidAPI répond 401. Les clés `fr.json` s'écrivent à la main, en vérifiant que les substituts `{…}` sont préservés à l'identique.
- **Deux assiduités dans le même produit.** À chaque fois qu'un fichier parle d'« attendance », vérifier laquelle. Un import depuis `services/attendance/` dans le domaine de séance est un défaut, pas un raccourci.
- **Committer n'est pas déployer.** Trois commits sont restés invisibles en ligne parce que rien ne les avait déployés. Un lot livré se termine par `mp-run deploy`, et le point d'arrêt se constate sur l'application en ligne.
