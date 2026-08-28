/**
 * French copy for the public library.
 *
 * A plain map rather than the dashboard's i18n stack: this surface ships one
 * language, and pulling in a runtime translation loader for a handful of strings
 * would cost more than it returns. Swap it for `@sveltekit-i18n` the day a second
 * language is actually needed.
 */
export const t = {
  siteName: 'MPStar',
  tagline: 'Centre de classes préparatoires',

  papersTitle: 'Sujets de concours',
  papersLead: 'Énoncés et corrigés, classés par matière, filière, concours et année.',

  filters: 'Filtres',
  matiere: 'Matière',
  filiere: 'Filière',
  concours: 'Concours',
  annee: 'Année',
  search: 'Rechercher',
  searchPlaceholder: 'Titre ou description…',
  clearFilters: 'Tout effacer',
  apply: 'Filtrer',

  resultsOne: 'sujet',
  resultsMany: 'sujets',
  empty: 'Aucun sujet ne correspond à ces critères.',
  emptyHint: 'Élargissez les filtres ou lancez une autre recherche.',

  previous: 'Précédent',
  next: 'Suivant',
  pageOf: 'Page {page} sur {total}',

  enonce: 'Énoncé',
  corrige: 'Corrigé',
  openPdf: 'Ouvrir le PDF',
  corrigeSoon: 'Corrigé à paraître',
  backToList: 'Retour aux sujets',
  notFound: 'Ce sujet est introuvable.',

  home: 'Accueil',
  classes: 'Classes',
  courses: 'Cours',
  myCourses: 'Mes cours',
  teacherHomeLead: 'Les classes dont vous avez la charge et les cours qui y sont rattachés.',
  studentHomeLead: 'Les cours auxquels vous êtes inscrit.',
  noEnrolledCourses: "Vous n'êtes inscrit à aucun cours.",
  noEnrolledCoursesHint: 'Un professeur doit vous ajouter à une classe.',
  noCourseYet: 'Aucun cours pour le moment.',
  noCourseYetHint: "Créez-en un depuis la fiche d'une classe.",
  myClasses: 'Mes classes',
  manageClasses: 'Gestion des classes',
  backToClasses: 'Retour aux classes',
  addPerson: 'Ajouter une personne',
  role: 'Rôle',
  roleTutor: 'Professeur',
  roleStudent: 'Élève',
  add: 'Ajouter',
  memberInvalid: 'Adresse ou rôle invalide.',
  memberFailed: "L'ajout a échoué.",
  memberAdded: 'Personne ajoutée.',
  backToCourses: 'Retour aux cours',
  section: 'section',
  sections: 'sections',
  lesson: 'leçon',
  lessons: 'leçons',
  newSection: 'Nouveau chapitre',
  sectionTitle: 'Intitulé du chapitre',
  addSection: 'Ajouter le chapitre',
  sectionTitleRequired: "L'intitulé est obligatoire.",
  sectionFailed: "L'ajout du chapitre a échoué.",
  sectionCreated: 'Chapitre ajouté.',
  emptyCourse: 'Ce cours est vide.',
  emptyCourseHint: 'Commencez par ajouter un chapitre.',
  emptyCourseStudentHint: "Votre professeur n'y a pas encore ajouté de contenu.",
  noLessonYet: 'Aucune leçon dans ce chapitre.',
  addLesson: 'Ajouter',
  addExercise: 'Ajouter',
  question: 'question',
  questions: 'questions',
  newQuestion: 'Nouvelle question',
  questionLabel: 'Énoncé',
  questionType: 'Type de réponse',
  typeParagraph: 'Rédaction',
  typeNumeric: 'Réponse numérique',
  typeFileUpload: 'Dépôt de copie',
  points: 'Points',
  pointsShort: 'pts',
  addQuestion: 'Ajouter la question',
  questionRequired: "L'énoncé est obligatoire.",
  questionFailed: "L'ajout a échoué.",
  questionAdded: 'Question ajoutée.',
  importPapers: 'Importer des sujets',
  importPapersHint:
    "Dépôt d'une archive azprose. Les formules sont composées et les figures stockées une fois pour toutes : la page publique ne charge aucune bibliothèque mathématique.",
  archiveFile: 'Archive (.zip)',
  archiveShape: 'bundle.json · enonce.md · corrige.md · images/',
  importArchive: 'Importer',
  paperCreated: 'Sujet créé',
  paperUpdated: 'Sujet mis à jour',
  figuresStored: 'Figures enregistrées',
  draft: 'brouillon',
  noPapers: 'Aucun sujet pour le moment.',
  importErrors: {
    missing: 'Choisissez une archive.',
    failed: "L'import a échoué."
  } as Record<string, string>,
  addResource: 'Ajouter un document rédigé',
  addResourceHint:
    "Un fichier markdown préparé à l'extérieur (azprose). Les formules sont composées une fois au dépôt : la page ne charge aucune bibliothèque mathématique.",
  resourceTitle: 'Titre',
  markdownFile: 'Fichier markdown',
  texPackages: 'Extensions TeX (séparées par des virgules)',
  preamble: 'Préambule LaTeX',
  resourceAdded: 'Document ajouté.',
  mathErrors: 'Formules non composées',
  resourceErrors: {
    missing: 'Indiquez un titre et un fichier markdown.',
    renderFailed: "L'ajout a échoué. Réessayez."
  } as Record<string, string>,
  documents: 'Documents',
  noDocuments: 'Aucun document joint.',
  attachFile: 'Joindre un fichier',
  remove: 'Retirer',
  uploadErrors: {
    missing: 'Choisissez un fichier.',
    tooLarge: 'Fichier trop volumineux (20 Mo maximum).',
    uploadFailed: 'Le dépôt a échoué. Réessayez.'
  } as Record<string, string>,
  myProgress: 'Ma progression',
  exercisesLabel: 'exercices',
  gradebook: 'Carnet de notes',
  gradebookLead: 'Les notes de la classe, par exercice.',
  noStudentHint: 'Ajoutez des élèves depuis la fiche de la classe.',
  noExerciseYet: 'Aucun exercice noté.',
  noExerciseYetHint: 'Créez un exercice, les notes apparaîtront ici.',
  grading: 'Copies à corriger',
  gradingLead: 'Les copies rendues pour ce cours, en attente de note.',
  noSubmission: 'Aucune copie rendue.',
  noSubmissionHint: 'Elles apparaîtront ici dès que vos élèves auront rendu.',
  unknownStudent: 'Élève inconnu',
  noAnswer: '(sans réponse)',
  feedback: 'Appréciation',
  saveGrade: 'Enregistrer la note',
  graded: 'Note enregistrée.',
  gradeFailed: "L'enregistrement de la note a échoué.",
  yourAnswer: 'Votre réponse',
  submitWork: 'Rendre ma copie',
  submitted: 'Copie rendue.',
  submitFailed: 'Le rendu a échoué.',
  alreadySubmitted: 'Copie déjà rendue.',
  alreadySubmittedHint: 'Votre professeur la corrigera prochainement.',
  noQuestion: 'Aucune question.',
  noQuestionHint: 'Ajoutez la première avec le formulaire ci-contre.',
  noQuestionStudentHint: "Votre professeur n'a pas encore rédigé cet exercice.",
  exerciseTitlePlaceholder: "Titre de l'exercice (TD, DS…)",
  dueBy: 'À rendre pour le',
  exerciseTitleRequired: 'Le titre est obligatoire.',
  exerciseFailed: "L'ajout de l'exercice a échoué.",
  lessonTitlePlaceholder: 'Titre de la leçon',
  lessonTitleRequired: 'Le titre est obligatoire.',
  lessonFailed: "L'ajout de la leçon a échoué.",
  locked: 'Verrouillée',
  exercise: 'Exercice',
  backToCourse: 'Retour au cours',
  save: 'Enregistrer',
  saved: 'Leçon enregistrée.',
  saveFailed: "L'enregistrement a échoué.",
  loadingEditor: "Chargement de l'éditeur…",
  editorFailed: "L'éditeur n'a pas pu être chargé.",
  lessonPlaceholder: 'Rédigez la leçon…',
  emptyLesson: 'Cette leçon est vide.',
  unsorted: 'Hors chapitre',
  newCourse: 'Nouveau cours',
  courseTitle: 'Intitulé',
  createCourse2: 'Créer et rattacher',
  courseTitleRequired: "L'intitulé est obligatoire.",
  courseCreateFailed: 'La création du cours a échoué.',
  courseCreatedNotAttached: 'Cours créé, mais le rattachement a échoué.',
  courseCreated: 'Cours créé et rattaché à la classe.',
  attachCourse: 'Rattacher un cours existant',
  course: 'Cours',
  attach: 'Rattacher',
  courseFailed: 'Le rattachement a échoué.',
  courseAttached: 'Cours rattaché. Les professeurs de la classe y ont désormais accès.',
  noCourseAvailable: 'Tous les cours sont déjà rattachés.',
  teachers: 'Professeurs',
  students: 'Élèves',
  noTeacher: 'Aucun professeur affecté.',
  noStudent: 'Aucun élève inscrit.',
  attachedCourses: 'Cours rattachés',
  manageClassesLead: 'Créer les classes du centre et suivre celles qui existent.',
  newClass: 'Nouvelle classe',
  className: 'Nom',
  classDescription: 'Description',
  createClass: 'Créer la classe',
  classNameRequired: 'Le nom est obligatoire.',
  classCreateFailed: 'La création a échoué.',
  classCreated: 'Classe créée.',
  existingClasses: 'Classes existantes',
  noClassYet: 'Aucune classe pour le moment.',
  noClassYetHint: 'Créez la première avec le formulaire ci-contre.',
  noClasses: "Aucune classe ne vous est affectée pour l'instant.",
  noClassesHint: 'Un administrateur doit vous ajouter à une classe pour que ses cours apparaissent ici.',
  noCourses: 'Aucun cours rattaché',
  courseOne: 'cours',
  courseMany: 'cours',
  signIn: 'Se connecter',
  email: 'Adresse électronique',
  password: 'Mot de passe',
  signInError: 'Connexion impossible. Vérifiez vos identifiants.',
  noOrgTitle: 'Compte sans organisation',
  noOrgBody: "Votre compte existe mais n'est rattaché à aucune organisation. Contactez un administrateur.",

  sortRecent: 'Plus récents',
  sortOldest: 'Plus anciens',
  sortTitle: 'Titre'
} as const;

export const MATIERE_LABELS: Record<string, string> = {
  mathematiques: 'Mathématiques',
  physique: 'Physique',
  chimie: 'Chimie',
  informatique: 'Informatique',
  'sciences-industrielles': 'Sciences industrielles',
  francais: 'Français',
  philosophie: 'Philosophie',
  anglais: 'Anglais',
  economie: 'Économie'
};

export function matiereLabel(value: string): string {
  return MATIERE_LABELS[value] ?? value;
}

export function formatCount(total: number): string {
  return `${total} ${total > 1 ? t.resultsMany : t.resultsOne}`;
}

/** ROLE ids from `@cio/utils/constants`: 1 admin, 2 tutor, 3 student. */
export const ROLE_LABELS: Record<number, string> = {
  1: 'Administrateur',
  2: 'Professeur',
  3: 'Élève'
};

export function roleLabel(roleId: number | null): string {
  return roleId === null ? '—' : (ROLE_LABELS[roleId] ?? '—');
}

/** Dates are shown in French long form; the API returns ISO strings. */
export function formatDueDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}
