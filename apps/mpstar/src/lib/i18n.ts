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

/**
 * Legal pages.
 *
 * Google requires an external OAuth app in production to publish a home page,
 * a privacy policy and terms of service, all on the authorized domain, before
 * the app can be submitted for brand verification. These two documents are
 * that, and they describe what this deployment actually does — the account
 * columns in `packages/db/src/schema.ts`, the `openid email profile` scopes
 * Better Auth requests, and this server's own mail and log retention.
 */
export type LegalSection = {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
};

export type LegalDocument = {
  title: string;
  lead: string;
  updated: string;
  sections: LegalSection[];
};

const CONTACT_EMAIL = 'help@mpstar.ma';

export const legalCommon = {
  contactEmail: CONTACT_EMAIL,
  privacyLabel: 'Confidentialité',
  termsLabel: "Conditions d'utilisation",
  contactLabel: 'Nous écrire'
};

export const privacyPolicy: LegalDocument = {
  title: 'Politique de confidentialité',
  lead: "Cette page décrit les données que MPStar recueille, l'usage qui en est fait, et comment en demander la suppression.",
  updated: 'Dernière mise à jour : 30 août 2026',
  sections: [
    {
      heading: 'Qui traite vos données',
      paragraphs: [
        "MPStar, centre de classes préparatoires, est responsable du traitement. Le site public mpstar.ma et l'espace de travail app.mpstar.ma sont exploités par le centre lui-même, sur son propre serveur. Pour toute question relative à vos données, écrivez à " +
          CONTACT_EMAIL +
          '.'
      ]
    },
    {
      heading: 'Ce que nous recueillons',
      paragraphs: [
        "La bibliothèque de sujets se consulte sans compte. La parcourir ne crée aucun enregistrement à votre nom : seul le journal technique du serveur note, comme tout serveur web, l'adresse IP, la page demandée et l'horodatage.",
        'Lorsque vous ouvrez un compte, nous conservons :'
      ],
      bullets: [
        "votre nom, votre adresse électronique, votre nom d'utilisateur, votre photo de profil le cas échéant, votre rôle (élève, professeur, administrateur) et la langue d'affichage ;",
        "l'adresse IP et le navigateur employés pour ouvrir la session, afin de la maintenir et de repérer un accès anormal ;",
        'votre travail pédagogique : cours suivis, classe, réponses aux exercices, notes et progression ;',
        "les courriers que le service vous adresse (vérification d'adresse, invitation, réinitialisation de mot de passe)."
      ]
    },
    {
      heading: 'La connexion avec Google',
      paragraphs: [
        "Si vous choisissez « Continuer avec Google », Google nous communique votre nom, votre adresse électronique, votre photo de profil et l'identifiant de votre compte. Les autorisations demandées se limitent à openid, email et profile : aucun autre service Google — messagerie, agenda, fichiers — n'est consulté, et votre mot de passe Google ne nous est jamais transmis.",
        "Ces données servent uniquement à créer votre compte MPStar et à vous reconnaître d'une visite à l'autre. Vous pouvez retirer cet accès à tout moment depuis les paramètres de votre compte Google."
      ]
    },
    {
      heading: 'Ce que nous ne faisons pas',
      paragraphs: [
        "Aucune donnée n'est vendue, louée, ni transmise à des fins publicitaires. Le site ne dépose aucun traceur publicitaire et n'emploie aucun outil de mesure d'audience tiers. Les seuls cookies déposés sont ceux qui maintiennent votre session ouverte et retiennent l'établissement que vous consultez."
      ]
    },
    {
      heading: 'Où vos données sont hébergées',
      paragraphs: [
        "Sur un serveur privé loué auprès de Contabo GmbH et hébergé en France. La base de données et les documents ne sont recopiés sur aucun service tiers. Les courriers électroniques partent du serveur de courrier du centre, sans intermédiaire d'envoi.",
        'Les deux seuls tiers qui interviennent sont donc Contabo, pour la machine, et Google, si et seulement si vous employez la connexion Google.'
      ]
    },
    {
      heading: 'Combien de temps nous les gardons',
      bullets: [
        "les données de compte et le travail pédagogique : tant que le compte existe, puis jusqu'à sa suppression sur votre demande ;",
        "les sessions : jusqu'à leur expiration ou votre déconnexion ;",
        'les journaux techniques du serveur : quatorze jours, après quoi ils sont effacés automatiquement.'
      ]
    },
    {
      heading: 'Vos droits',
      paragraphs: [
        "Conformément à la loi 09-08 relative à la protection des personnes physiques à l'égard du traitement des données à caractère personnel, vous disposez d'un droit d'accès, de rectification, d'opposition et de suppression. Adressez votre demande à " +
          CONTACT_EMAIL +
          " : nous y répondons dans un délai raisonnable, et la suppression d'un compte entraîne celle des données qui s'y rattachent.",
        'Si vous êtes un élève mineur, un parent ou tuteur peut exercer ces droits à votre place.'
      ]
    },
    {
      heading: 'Modifications',
      paragraphs: [
        "Cette page peut évoluer si le service change. La date de dernière mise à jour figure en tête ; une modification substantielle sera signalée aux titulaires d'un compte par courrier électronique."
      ]
    }
  ]
};

export const termsOfService: LegalDocument = {
  title: "Conditions d'utilisation",
  lead: "Les règles d'usage du site mpstar.ma et de l'espace de travail app.mpstar.ma.",
  updated: 'Dernière mise à jour : 30 août 2026',
  sections: [
    {
      heading: 'Objet',
      paragraphs: [
        "MPStar met à disposition une bibliothèque de sujets de concours, consultable librement, et un espace de travail réservé aux élèves, professeurs et administrateurs du centre. L'usage du site vaut acceptation des présentes conditions."
      ]
    },
    {
      heading: 'Votre compte',
      paragraphs: [
        "Un compte est personnel. Vous vous engagez à fournir des informations exactes, à garder vos identifiants confidentiels et à nous signaler tout usage que vous n'auriez pas autorisé. Les comptes d'élèves et de professeurs sont ouverts par le centre ou sur invitation."
      ]
    },
    {
      heading: 'Usage des contenus',
      paragraphs: [
        "Les énoncés de concours sont des documents publics. Les corrigés, cours, exercices et corrections publiés par le centre sont le fruit de son travail : ils sont mis à votre disposition pour votre préparation personnelle. Leur rediffusion, leur vente ou leur republication, en tout ou partie, requiert l'accord écrit du centre.",
        "Si vous estimez qu'un document publié porte atteinte à vos droits, écrivez à " +
          CONTACT_EMAIL +
          " : il sera retiré le temps de l'examen de votre demande."
      ]
    },
    {
      heading: 'Comportement attendu',
      paragraphs: [
        "Il est interdit de tenter d'accéder aux comptes ou aux travaux d'autrui, de perturber le fonctionnement du service, d'y déposer un contenu illicite, ou d'en extraire massivement le contenu par des moyens automatisés."
      ]
    },
    {
      heading: 'Disponibilité',
      paragraphs: [
        "Le service est fourni en l'état. Le centre s'efforce de le maintenir accessible, mais des interruptions peuvent survenir pour maintenance ou pour une cause qui lui échappe. Aucune disponibilité ininterrompue n'est garantie, et la conservation de vos travaux ne dispense pas d'en garder copie lorsqu'ils comptent pour vous."
      ]
    },
    {
      heading: 'Suspension',
      paragraphs: [
        'Un compte qui contrevient à ces conditions peut être suspendu ou fermé, après avertissement lorsque les circonstances le permettent.'
      ]
    },
    {
      heading: 'Modification des conditions',
      paragraphs: [
        "Ces conditions peuvent être modifiées. La date de dernière mise à jour figure en tête, et une modification substantielle sera signalée aux titulaires d'un compte."
      ]
    },
    {
      heading: 'Droit applicable',
      paragraphs: [
        'Les présentes conditions sont régies par le droit marocain. Pour toute question, écrivez à ' +
          CONTACT_EMAIL +
          '.'
      ]
    }
  ]
};

/**
 * Home page.
 *
 * The root used to redirect into the library, which left a visitor with no way
 * back and gave Google's OAuth verification nothing to look at — a home page
 * that is only a sign-in form is explicitly refused. So the root is a page of
 * its own: what the centre is, what is open to everyone, and one way in.
 */
export const homePage = {
  title: 'Centre de classes préparatoires',
  lead: 'MPStar prépare aux concours des grandes écoles. Les élèves inscrits y suivent leurs cours et rendent leurs devoirs ; la bibliothèque de sujets, elle, est ouverte à tous.',
  signInHint: 'Vous êtes élève ou professeur au centre ?',
  cards: [
    {
      href: '/sujets',
      title: 'Sujets de concours',
      body: 'Énoncés et corrigés classés par matière, filière, concours et année. Consultation libre, sans compte.'
    },
    {
      href: '/connexion',
      title: 'Cours et classes',
      body: 'Les élèves du centre retrouvent leurs cours, leur classe et le travail à préparer, après connexion.'
    },
    {
      href: '/connexion',
      title: 'Devoirs et corrections',
      body: 'Les copies se rendent en ligne ; les professeurs les corrigent et les annotent au même endroit.'
    }
  ]
};

export const header = {
  openApp: "Accéder à l'application",
  signOut: 'Se déconnecter'
};
