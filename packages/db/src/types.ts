// Database types generated from schema using Drizzle's built-in type inference
// This file contains all TypeScript types for the database
// Naming convention: T prefix for types

import * as schema from './schema';

export type TUser = typeof schema.user.$inferSelect;
export type TNewUser = typeof schema.user.$inferInsert;

export type TSsoProvider = typeof schema.ssoProvider.$inferSelect;
export type TNewSsoProvider = typeof schema.ssoProvider.$inferInsert;

export type TSession = typeof schema.session.$inferSelect;
export type TNewSession = typeof schema.session.$inferInsert;

export type TAccount = typeof schema.account.$inferSelect;
export type TNewAccount = typeof schema.account.$inferInsert;

export type TVerification = typeof schema.verification.$inferSelect;
export type TNewVerification = typeof schema.verification.$inferInsert;

export type TAnalyticsLoginEvents = typeof schema.analyticsLoginEvents.$inferSelect;
export type TNewAnalyticsLoginEvents = typeof schema.analyticsLoginEvents.$inferInsert;

export type TAnalyticsPageEvent = typeof schema.analyticsPageEvent.$inferSelect;
export type TNewAnalyticsPageEvent = typeof schema.analyticsPageEvent.$inferInsert;

export type TAnalyticsOrgDaily = typeof schema.analyticsOrgDaily.$inferSelect;
export type TNewAnalyticsOrgDaily = typeof schema.analyticsOrgDaily.$inferInsert;

export type TAnalyticsCourseDaily = typeof schema.analyticsCourseDaily.$inferSelect;
export type TNewAnalyticsCourseDaily = typeof schema.analyticsCourseDaily.$inferInsert;

export type TAnalyticsCountryDaily = typeof schema.analyticsCountryDaily.$inferSelect;
export type TNewAnalyticsCountryDaily = typeof schema.analyticsCountryDaily.$inferInsert;

export type TCourseSection = typeof schema.courseSection.$inferSelect;
export type TNewCourseSection = typeof schema.courseSection.$inferInsert;

export type TGroup = typeof schema.group.$inferSelect;
export type TNewGroup = typeof schema.group.$inferInsert;

export type TGroupAttendance = typeof schema.groupAttendance.$inferSelect;
export type TNewGroupAttendance = typeof schema.groupAttendance.$inferInsert;

export type TCurrency = typeof schema.currency.$inferSelect;
export type TNewCurrency = typeof schema.currency.$inferInsert;

export type TAppsPollOption = typeof schema.appsPollOption.$inferSelect;
export type TNewAppsPollOption = typeof schema.appsPollOption.$inferInsert;

export type TProfile = typeof schema.profile.$inferSelect;
export type TNewProfile = typeof schema.profile.$inferInsert;

export type TOption = typeof schema.option.$inferSelect;
export type TNewOption = typeof schema.option.$inferInsert;

export type TQuizPlay = typeof schema.quizPlay.$inferSelect;
export type TNewQuizPlay = typeof schema.quizPlay.$inferInsert;

export type TOrganizationContacts = typeof schema.organizationContacts.$inferSelect;
export type TNewOrganizationContacts = typeof schema.organizationContacts.$inferInsert;

export type TLessonComment = typeof schema.lessonComment.$inferSelect;
export type TNewLessonComment = typeof schema.lessonComment.$inferInsert;

export type TQuiz = typeof schema.quiz.$inferSelect;
export type TNewQuiz = typeof schema.quiz.$inferInsert;

export type TSubmission = typeof schema.submission.$inferSelect;
export type TNewSubmission = typeof schema.submission.$inferInsert;

export type TSubmissionstatus = typeof schema.submissionstatus.$inferSelect;
export type TNewSubmissionstatus = typeof schema.submissionstatus.$inferInsert;

export type TCourse = typeof schema.course.$inferSelect;
export type TNewCourse = typeof schema.course.$inferInsert;

export type TCourseCompletionRecord = typeof schema.courseCompletionRecord.$inferSelect;
export type TNewCourseCompletionRecord = typeof schema.courseCompletionRecord.$inferInsert;

export type TCourseCompletionNotificationEvent = typeof schema.courseCompletionNotificationEvent.$inferSelect;
export type TNewCourseCompletionNotificationEvent = typeof schema.courseCompletionNotificationEvent.$inferInsert;

export type TCourseCertificateIssue = typeof schema.courseCertificateIssue.$inferSelect;
export type TNewCourseCertificateIssue = typeof schema.courseCertificateIssue.$inferInsert;

export type TAppsPoll = typeof schema.appsPoll.$inferSelect;
export type TNewAppsPoll = typeof schema.appsPoll.$inferInsert;

export type TVideoTranscripts = typeof schema.videoTranscripts.$inferSelect;
export type TNewVideoTranscripts = typeof schema.videoTranscripts.$inferInsert;

export type TOrganizationEmaillist = typeof schema.organizationEmaillist.$inferSelect;
export type TNewOrganizationEmaillist = typeof schema.organizationEmaillist.$inferInsert;

export type TLesson = typeof schema.lesson.$inferSelect;
export type TNewLesson = typeof schema.lesson.$inferInsert;

export type TAsset = typeof schema.asset.$inferSelect;
export type TNewAsset = typeof schema.asset.$inferInsert;

export type TAssetUsage = typeof schema.assetUsage.$inferSelect;
export type TNewAssetUsage = typeof schema.assetUsage.$inferInsert;

export type TAppsPollSubmission = typeof schema.appsPollSubmission.$inferSelect;
export type TNewAppsPollSubmission = typeof schema.appsPollSubmission.$inferInsert;

export type TExercise = typeof schema.exercise.$inferSelect;
export type TNewExercise = typeof schema.exercise.$inferInsert;

export type TExerciseSection = typeof schema.exerciseSection.$inferSelect;
export type TNewExerciseSection = typeof schema.exerciseSection.$inferInsert;

export type TGroupmember = typeof schema.groupmember.$inferSelect;
export type TNewGroupmember = typeof schema.groupmember.$inferInsert;

export type TCourseInvite = typeof schema.courseInvite.$inferSelect;
export type TNewCourseInvite = typeof schema.courseInvite.$inferInsert;

export type TCourseInviteAudit = typeof schema.courseInviteAudit.$inferSelect;
export type TNewCourseInviteAudit = typeof schema.courseInviteAudit.$inferInsert;

export type TOrganizationInvite = typeof schema.organizationInvite.$inferSelect;
export type TNewOrganizationInvite = typeof schema.organizationInvite.$inferInsert;

export type TOrganizationInviteAudit = typeof schema.organizationInviteAudit.$inferSelect;
export type TNewOrganizationInviteAudit = typeof schema.organizationInviteAudit.$inferInsert;

export type TLessonVideoProgress = typeof schema.lessonVideoProgress.$inferSelect;
export type TNewLessonVideoProgress = typeof schema.lessonVideoProgress.$inferInsert;

export type TLessonCompletion = typeof schema.lessonCompletion.$inferSelect;
export type TNewLessonCompletion = typeof schema.lessonCompletion.$inferInsert;

export type TCommunityAnswer = typeof schema.communityAnswer.$inferSelect;
export type TNewCommunityAnswer = typeof schema.communityAnswer.$inferInsert;

export type TCommunityQuestion = typeof schema.communityQuestion.$inferSelect;
export type TNewCommunityQuestion = typeof schema.communityQuestion.$inferInsert;

export type TCourseNewsfeed = typeof schema.courseNewsfeed.$inferSelect;
export type TNewCourseNewsfeed = typeof schema.courseNewsfeed.$inferInsert;

export type TCourseNewsfeedComment = typeof schema.courseNewsfeedComment.$inferSelect;
export type TNewCourseNewsfeedComment = typeof schema.courseNewsfeedComment.$inferInsert;

export type TTestTenant = typeof schema.testTenant.$inferSelect;
export type TNewTestTenant = typeof schema.testTenant.$inferInsert;

export type TOrganizationPlan = typeof schema.organizationPlan.$inferSelect;
export type TNewOrganizationPlan = typeof schema.organizationPlan.$inferInsert;

export type TLessonLanguage = typeof schema.lessonLanguage.$inferSelect;
export type TNewLessonLanguage = typeof schema.lessonLanguage.$inferInsert;

export type TLessonLanguageHistory = typeof schema.lessonLanguageHistory.$inferSelect;
export type TNewLessonLanguageHistory = typeof schema.lessonLanguageHistory.$inferInsert;

export type TOrganizationmember = typeof schema.organizationmember.$inferSelect;
export type TNewOrganizationmember = typeof schema.organizationmember.$inferInsert;

export type TOrganizationmemberEmailNotifications = typeof schema.organizationmemberEmailNotifications.$inferSelect;
export type TNewOrganizationmemberEmailNotifications = typeof schema.organizationmemberEmailNotifications.$inferInsert;

export type TQuestion = typeof schema.question.$inferSelect;
export type TNewQuestion = typeof schema.question.$inferInsert;

export type TQuestionAnswer = typeof schema.questionAnswer.$inferSelect;
export type TNewQuestionAnswer = typeof schema.questionAnswer.$inferInsert;

export type TQuestionType = typeof schema.questionType.$inferSelect;
export type TNewQuestionType = typeof schema.questionType.$inferInsert;

export type TRole = typeof schema.role.$inferSelect;
export type TNewRole = typeof schema.role.$inferInsert;

export type TWaitinglist = typeof schema.waitinglist.$inferSelect;
export type TNewWaitinglist = typeof schema.waitinglist.$inferInsert;

export type TOrganization = typeof schema.organization.$inferSelect;
export type TNewOrganization = typeof schema.organization.$inferInsert;

export type TTagGroup = typeof schema.tagGroup.$inferSelect;
export type TNewTagGroup = typeof schema.tagGroup.$inferInsert;

export type TTag = typeof schema.tag.$inferSelect;
export type TNewTag = typeof schema.tag.$inferInsert;

export type TTagAssignment = typeof schema.tagAssignment.$inferSelect;
export type TNewTagAssignment = typeof schema.tagAssignment.$inferInsert;

export type TWidget = typeof schema.widget.$inferSelect;
export type TNewWidget = typeof schema.widget.$inferInsert;

export type TWidgetCourse = typeof schema.widgetCourse.$inferSelect;
export type TNewWidgetCourse = typeof schema.widgetCourse.$inferInsert;

export type TWidgetVersion = typeof schema.widgetVersion.$inferSelect;
export type TNewWidgetVersion = typeof schema.widgetVersion.$inferInsert;

export type TExerciseTemplate = typeof schema.exerciseTemplate.$inferSelect;
export type TNewExerciseTemplate = typeof schema.exerciseTemplate.$inferInsert;

export type TOrganizationAuthPolicy = typeof schema.organizationAuthPolicy.$inferSelect;
export type TNewOrganizationAuthPolicy = typeof schema.organizationAuthPolicy.$inferInsert;

export type TOrganizationSsoConfig = typeof schema.organizationSsoConfig.$inferSelect;
export type TNewOrganizationSsoConfig = typeof schema.organizationSsoConfig.$inferInsert;

export type TOrganizationTokenAuth = typeof schema.organizationTokenAuth.$inferSelect;
export type TNewOrganizationTokenAuth = typeof schema.organizationTokenAuth.$inferInsert;

export type TOrganizationApiKey = typeof schema.organizationApiKey.$inferSelect;
export type TNewOrganizationApiKey = typeof schema.organizationApiKey.$inferInsert;

export type TOrganizationAutomationUsage = typeof schema.organizationAutomationUsage.$inferSelect;
export type TNewOrganizationAutomationUsage = typeof schema.organizationAutomationUsage.$inferInsert;

export type TCourseImportDraft = typeof schema.courseImportDraft.$inferSelect;
export type TNewCourseImportDraft = typeof schema.courseImportDraft.$inferInsert;

export type TProgram = typeof schema.program.$inferSelect;
export type TNewProgram = typeof schema.program.$inferInsert;

export type TProgramCourse = typeof schema.programCourse.$inferSelect;
export type TNewProgramCourse = typeof schema.programCourse.$inferInsert;

export type TProgramMember = typeof schema.programMember.$inferSelect;
export type TNewProgramMember = typeof schema.programMember.$inferInsert;

export type TProgramNewsfeed = typeof schema.programNewsfeed.$inferSelect;
export type TNewProgramNewsfeed = typeof schema.programNewsfeed.$inferInsert;

export type TProgramNewsfeedComment = typeof schema.programNewsfeedComment.$inferSelect;
export type TNewProgramNewsfeedComment = typeof schema.programNewsfeedComment.$inferInsert;

export type TProgramGoal = typeof schema.programGoal.$inferSelect;
export type TNewProgramGoal = typeof schema.programGoal.$inferInsert;

export type TProgramGoalAssignment = typeof schema.programGoalAssignment.$inferSelect;
export type TNewProgramGoalAssignment = typeof schema.programGoalAssignment.$inferInsert;

export type TCohort = typeof schema.cohort.$inferSelect;
export type TNewCohort = typeof schema.cohort.$inferInsert;

export type TCohortCourse = typeof schema.cohortCourse.$inferSelect;
export type TNewCohortCourse = typeof schema.cohortCourse.$inferInsert;

export type TCohortMember = typeof schema.cohortMember.$inferSelect;
export type TNewCohortMember = typeof schema.cohortMember.$inferInsert;

export type TCohortNewsfeed = typeof schema.cohortNewsfeed.$inferSelect;
export type TNewCohortNewsfeed = typeof schema.cohortNewsfeed.$inferInsert;

export type TCohortNewsfeedComment = typeof schema.cohortNewsfeedComment.$inferSelect;
export type TNewCohortNewsfeedComment = typeof schema.cohortNewsfeedComment.$inferInsert;

export type TCohortGoal = typeof schema.cohortGoal.$inferSelect;
export type TNewCohortGoal = typeof schema.cohortGoal.$inferInsert;

export type TCohortGoalAssignment = typeof schema.cohortGoalAssignment.$inferSelect;
export type TNewCohortGoalAssignment = typeof schema.cohortGoalAssignment.$inferInsert;

export type TAiTokenUsage = typeof schema.aiTokenUsage.$inferSelect;
export type TNewAiTokenUsage = typeof schema.aiTokenUsage.$inferInsert;

export type TAiCreditBalance = typeof schema.aiCreditBalance.$inferSelect;
export type TNewAiCreditBalance = typeof schema.aiCreditBalance.$inferInsert;

export type TAiCreditPurchase = typeof schema.aiCreditPurchase.$inferSelect;
export type TNewAiCreditPurchase = typeof schema.aiCreditPurchase.$inferInsert;

export type TAiTutorMessageCount = typeof schema.aiTutorMessageCount.$inferSelect;
export type TNewAiTutorMessageCount = typeof schema.aiTutorMessageCount.$inferInsert;

export type TAiTutorCapEvent = typeof schema.aiTutorCapEvent.$inferSelect;
export type TNewAiTutorCapEvent = typeof schema.aiTutorCapEvent.$inferInsert;

export type TAiChatConversation = typeof schema.aiChatConversation.$inferSelect;
export type TNewAiChatConversation = typeof schema.aiChatConversation.$inferInsert;

export type TAiChatModelContext = typeof schema.aiChatModelContext.$inferSelect;
export type TNewAiChatModelContext = typeof schema.aiChatModelContext.$inferInsert;

export type TAiChatDocument = typeof schema.aiChatDocument.$inferSelect;
export type TNewAiChatDocument = typeof schema.aiChatDocument.$inferInsert;

export type TAiAgentRun = typeof schema.aiAgentRun.$inferSelect;
export type TNewAiAgentRun = typeof schema.aiAgentRun.$inferInsert;

export type TAiAgentRunStep = typeof schema.aiAgentRunStep.$inferSelect;
export type TNewAiAgentRunStep = typeof schema.aiAgentRunStep.$inferInsert;

export type TAiAgentRunEvent = typeof schema.aiAgentRunEvent.$inferSelect;
export type TNewAiAgentRunEvent = typeof schema.aiAgentRunEvent.$inferInsert;

export type TMediaJob = typeof schema.mediaJob.$inferSelect;
export type TNewMediaJob = typeof schema.mediaJob.$inferInsert;

export type TJobStep = typeof schema.jobStep.$inferSelect;
export type TNewJobStep = typeof schema.jobStep.$inferInsert;

export type TMediaTranscript = typeof schema.mediaTranscript.$inferSelect;
export type TNewMediaTranscript = typeof schema.mediaTranscript.$inferInsert;

export type TDeadLetterJob = typeof schema.deadLetterJob.$inferSelect;
export type TNewDeadLetterJob = typeof schema.deadLetterJob.$inferInsert;

export type TExamPaper = typeof schema.examPaper.$inferSelect;
export type TNewExamPaper = typeof schema.examPaper.$inferInsert;

export type TExamPaperResource = typeof schema.examPaperResource.$inferSelect;
export type TNewExamPaperResource = typeof schema.examPaperResource.$inferInsert;

export type TCoefficientGrid = typeof schema.coefficientGrid.$inferSelect;
export type TNewCoefficientGrid = typeof schema.coefficientGrid.$inferInsert;
export type TCoefficientGridEntry = typeof schema.coefficientGridEntry.$inferSelect;
export type TSubject = typeof schema.subject.$inferSelect;
export type TNewSubject = typeof schema.subject.$inferInsert;
export type TAcademicTerm = typeof schema.academicTerm.$inferSelect;
export type TNewAcademicTerm = typeof schema.academicTerm.$inferInsert;
export type TAssessmentCohort = typeof schema.assessmentCohort.$inferSelect;
export type TAssessment = typeof schema.assessment.$inferSelect;
export type TNewAssessment = typeof schema.assessment.$inferInsert;

export type TAssessmentResult = typeof schema.assessmentResult.$inferSelect;
export type TNewAssessmentResult = typeof schema.assessmentResult.$inferInsert;

export type TAssessmentKind = (typeof schema.assessmentKind.enumValues)[number];

export type TClassTeacher = typeof schema.classTeacher.$inferSelect;
export type TNewClassTeacher = typeof schema.classTeacher.$inferInsert;

export type TTeacherSubject = typeof schema.teacherSubject.$inferSelect;

export type TSeanceTeacher = typeof schema.seanceTeacher.$inferSelect;
export type TSeanceRuleTeacher = typeof schema.seanceRuleTeacher.$inferSelect;

export type TSeanceAttachment = typeof schema.seanceAttachment.$inferSelect;
export type TNewSeanceAttachment = typeof schema.seanceAttachment.$inferInsert;

export type TClassGroup = typeof schema.classGroup.$inferSelect;
export type TNewClassGroup = typeof schema.classGroup.$inferInsert;
export type TClassGroupMember = typeof schema.classGroupMember.$inferSelect;
export type TNewTeacherSubject = typeof schema.teacherSubject.$inferInsert;

export type TSeance = typeof schema.seance.$inferSelect;
export type TNewSeance = typeof schema.seance.$inferInsert;

export type TSeanceRule = typeof schema.seanceRule.$inferSelect;
export type TNewSeanceRule = typeof schema.seanceRule.$inferInsert;

export type TCourseType = (typeof schema.courseType.enumValues)[number];

export type TLocale = (typeof schema.locale.enumValues)[number];

export type TPlan = (typeof schema.plan.enumValues)[number];

export type TCourseImportSourceType = (typeof schema.courseImportSourceType.enumValues)[number];

export type TCourseImportDraftStatus = (typeof schema.courseImportDraftStatus.enumValues)[number];

export type TOrganizationApiKeyType = (typeof schema.organizationApiKeyType.enumValues)[number];

export type TAutomationUsageCategory = (typeof schema.automationUsageCategory.enumValues)[number];

export type TAiAgentRunStatus = (typeof schema.aiAgentRunStatus.enumValues)[number];

export type TWidgetStatus = (typeof schema.widgetStatus.enumValues)[number];

export type TWidgetLayoutType = (typeof schema.widgetLayoutType.enumValues)[number];

export type TWidgetSelectionMode = (typeof schema.widgetSelectionMode.enumValues)[number];

export type TCourseInviteEventType = (typeof schema.courseInviteEventType.enumValues)[number];

export type TOrganizationInviteEventType = (typeof schema.organizationInviteEventType.enumValues)[number];

export type TOrganizationInviteType = (typeof schema.organizationInviteType.enumValues)[number];

export type TOrganizationSsoProviderType = (typeof schema.organizationSsoProviderType.enumValues)[number];

export type TProgramStatus = (typeof schema.programStatus.enumValues)[number];

export type TProgramGoalType = (typeof schema.programGoalType.enumValues)[number];

export type TProgramGoalDeadlineKind = (typeof schema.programGoalDeadlineKind.enumValues)[number];

export type TProgramGoalStatus = (typeof schema.programGoalStatus.enumValues)[number];

export type TProgramGoalAssignmentStatus = (typeof schema.programGoalAssignmentStatus.enumValues)[number];

export type TCohortStatus = (typeof schema.cohortStatus.enumValues)[number];

export type TCohortGoalType = (typeof schema.cohortGoalType.enumValues)[number];

export type TCohortGoalDeadlineKind = (typeof schema.cohortGoalDeadlineKind.enumValues)[number];

export type TCohortGoalStatus = (typeof schema.cohortGoalStatus.enumValues)[number];

export type TCohortGoalAssignmentStatus = (typeof schema.cohortGoalAssignmentStatus.enumValues)[number];

export type TJobStatus = (typeof schema.jobStatus.enumValues)[number];
