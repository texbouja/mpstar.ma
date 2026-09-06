import * as z from 'zod';

import { ROLE, blockedSubdomain, isOrgTeamInviteRole } from '@cio/utils/constants';

export const ZGetOrganizations = z.object({
  siteName: z.string().min(1).optional(),
  customDomain: z.string().min(1).optional(),
  /**
   * Accepts a real boolean (server-side direct calls) or the URL-encoded `'true'`/`'false'`
   * string Hono RPC produces when serializing query params.
   */
  isCustomDomainVerified: z
    .union([z.boolean(), z.literal('true').transform(() => true), z.literal('false').transform(() => false)])
    .optional()
});

export type TGetOrganizations = z.infer<typeof ZGetOrganizations>;

export const ZGetCoursesBySiteName = z.object({
  siteName: z.string().min(1),
  tags: z.string().optional(),
  types: z.string().optional(),
  search: z.string().trim().optional(),
  pricing: z.enum(['free', 'paid']).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional()
});

export type TGetCoursesBySiteName = z.infer<typeof ZGetCoursesBySiteName>;

export const ZGetOrganizationCoursesQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional(),
  tags: z.string().optional()
});

export type TGetOrganizationCoursesQuery = z.infer<typeof ZGetOrganizationCoursesQuery>;

export const ZGetOrgSetup = z.object({
  siteName: z.string().min(1)
});

export type TGetOrgSetup = z.infer<typeof ZGetOrgSetup>;

export const ZCreateOrgPlan = z.object({
  orgId: z.uuid(),
  planName: z.enum(['EARLY_ADOPTER', 'ENTERPRISE', 'BASIC']),
  subscriptionId: z.string().min(1),
  triggeredBy: z.number().int().positive(),
  payload: z.record(z.string(), z.unknown())
});

export type TCreateOrgPlan = z.infer<typeof ZCreateOrgPlan>;

export const ZUpdateOrgPlan = z.object({
  subscriptionId: z.string().min(1),
  payload: z.record(z.string(), z.unknown())
});

export type TUpdateOrgPlan = z.infer<typeof ZUpdateOrgPlan>;

export const ZCancelOrgPlan = z.object({
  subscriptionId: z.string().min(1),
  payload: z.record(z.string(), z.unknown())
});

export type TCancelOrgPlan = z.infer<typeof ZCancelOrgPlan>;

export const ZCreateOrganization = z.object({
  name: z
    .string()
    .min(5)
    .refine((val) => !/^[-]|[-]$/.test(val), {
      message: 'Organization name cannot start or end with a hyphen'
    }),
  siteName: z
    .string()
    .min(5)
    .refine((val) => !/^[-]|[-]$/.test(val), {
      message: 'Site name cannot start or end with a hyphen'
    })
    .refine((val) => !blockedSubdomain.includes(val), {
      message: 'Sitename already exists.'
    })
});

export type TCreateOrganization = z.infer<typeof ZCreateOrganization>;

export const ZUpdateOrganization = z.object({
  name: z
    .string()
    .min(5)
    .refine((val) => !/^[-]|[-]$/.test(val), {
      message: 'Organization name cannot start or end with a hyphen'
    })
    .optional(),
  avatarUrl: z.url().optional(),
  favicon: z.union([z.url(), z.null()]).optional(),
  theme: z.string().optional(),
  landingpage: z.record(z.string(), z.unknown()).optional(),
  siteName: z.string().min(1).optional(),
  customDomain: z.string().nullable().optional(),
  isCustomDomainVerified: z.boolean().optional(),
  customization: z.record(z.string(), z.unknown()).optional(),
  disableSignup: z.boolean().optional(),
  disableSignupMessage: z.string().optional(),
  disableEmailPassword: z.boolean().optional(),
  disableGoogleAuth: z.boolean().optional(),
  /** Nested settings (stored in organization.settings JSONB). signup.inviteOnly = true means invite-only signup. */
  settings: z
    .object({
      signup: z
        .object({
          inviteOnly: z.boolean().optional()
        })
        .optional(),
      internalEnrollmentOnly: z.boolean().optional(),
      emailNotifications: z
        .object({
          newStudent: z.boolean().optional(),
          newSubmission: z.boolean().optional(),
          gradingResult: z.boolean().optional(),
          newsfeed: z.boolean().optional(),
          quizAssigned: z.boolean().optional(),
          cohortReminder: z.boolean().optional(),
          session: z.boolean().optional(),
          enrollmentWelcome: z.boolean().optional(),
          courseCompletion: z.boolean().optional()
        })
        .optional()
    })
    .optional()
});

export type TUpdateOrganization = z.infer<typeof ZUpdateOrganization>;

export const ZInviteTeamMembers = z.object({
  emails: z.array(z.string().email()).min(1).max(50),
  roleId: z.number().int().positive()
});

export type TInviteTeamMembers = z.infer<typeof ZInviteTeamMembers>;

/**
 * Adding a colleague who is active immediately, without an invitation.
 *
 * The invitation still exists beside this: it is for someone who already has an
 * address and will choose their own password. This is for the house's own staff,
 * who are given an address of the house on the spot.
 *
 * `localPart` is the left-hand side of the address the platform opens — the
 * domain is the organization's, never the caller's choice. `contactEmail` is a
 * personal address, used once, to tell the person their account exists.
 */
/**
 * Une adresse du dehors est-elle exigible pour ce rôle ?
 *
 * **Oui pour STAFF et ADMIN.** Ils écrivent dans les données des élèves — les
 * notes, notamment, que les tuteurs ne peuvent que lire —, et un compte qui
 * écrit doit avoir une voie de récupération qui ne dépende pas de
 * l'administrateur lui-même : le jour où c'est l'administrateur qui a oublié
 * son mot de passe, il n'y a plus personne pour le lui rendre.
 *
 * Le tuteur, lui, peut s'en passer : sa voie de retour est l'administrateur, et
 * il ne perd rien d'irremplaçable. Cette souplesse est faite pour un cas
 * exceptionnel, pas pour l'usage courant.
 */
export function requiresOutsideAddress(roleId: number): boolean {
  return roleId === ROLE.ADMIN || roleId === ROLE.STAFF;
}

export const ZCreateTeamMember = z.object({
  fullname: z.string().trim().min(2).max(120),
  /** `sehli` for `sehli@mpstar.ma`: letters, digits, dot and dash, nothing else. */
  localPart: z
    .string()
    .trim()
    .toLowerCase()
    .min(2)
    .max(64)
    .regex(/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/, 'An address is made of letters, digits, dots and dashes'),
  /**
   * Refused unless it is a role of the team: creating someone as a STUDENT here
   * would produce a member the team listing does not show and cannot undo.
   */
  roleId: z.number().int().positive().refine(isOrgTeamInviteRole, 'This is not a role of the team'),
  /**
   * L'adresse personnelle, conservée et notifiée une fois.
   *
   * Elle ne devient jamais l'identifiant de connexion : c'est l'adresse de la
   * maison qui l'est. Elle sert à joindre la personne avant qu'elle ne sache
   * qu'elle a une boîte chez nous, et après, quand cette boîte reste fermée.
   */
  contactEmail: z.string().email().optional().or(z.literal('')),
  /** What this person teaches. Empty for someone who does not teach. */
  subjectIds: z.array(z.string().uuid()).max(30).default([])
});
export type TCreateTeamMember = z.infer<typeof ZCreateTeamMember>;

/**
 * Closing or reopening an account.
 *
 * A boolean and not a verb: the screen shows a state and sends the state it
 * wants, so pressing the same control twice can never produce two bans.
 */
/**
 * Ce qu'un enseignant tient : des couples classe + matière.
 *
 * La fiche du membre est la **source de vérité** de ces affectations ; l'emploi
 * du temps s'y conforme au lieu de les redemander à chaque séance. Les groupes
 * de colle n'entrent pas ici : ils tournent, et ne sont pas des classes.
 */
export const ZSetTeacherClasses = z.object({
  assignments: z.array(z.object({ cohortId: z.string().uuid(), subjectId: z.string().uuid() })).max(60)
});
export type TSetTeacherClasses = z.infer<typeof ZSetTeacherClasses>;

export const ZSetTeamMemberActive = z.object({
  active: z.boolean()
});
export type TSetTeamMemberActive = z.infer<typeof ZSetTeamMemberActive>;

/**
 * Correcting a member after the fact.
 *
 * The address is **not** here, and that is the point: it is the login, the
 * mailbox and the identity the mail server knows. Changing it would leave a
 * mailbox behind under the old name and break every message already addressed
 * to it. A wrong address is fixed by closing the account and opening another.
 *
 * Everything else is a mistake one should be able to undo: a misspelt name, a
 * role given in haste, a subject forgotten.
 */
export const ZUpdateTeamMember = z.object({
  fullname: z.string().trim().min(2).max(120),
  /** Vide efface l'adresse personnelle ; absent la laisse telle quelle. */
  contactEmail: z.string().email().optional().or(z.literal('')),
  roleId: z.number().int().positive().refine(isOrgTeamInviteRole, 'This is not a role of the team'),
  subjectIds: z.array(z.string().uuid()).max(30).default([])
});
export type TUpdateTeamMember = z.infer<typeof ZUpdateTeamMember>;

/** What one member teaches, edited from the team screen. */
export const ZSetTeacherSubjects = z.object({
  subjectIds: z.array(z.string().uuid()).max(30)
});
export type TSetTeacherSubjects = z.infer<typeof ZSetTeacherSubjects>;

/** A member designated by their profile id — the id the team listing carries. */
export const ZTeamMemberParam = z.object({ profileId: z.string().uuid() });
export type TTeamMemberParam = z.infer<typeof ZTeamMemberParam>;

export const ZRemoveTeamMember = z.object({
  memberId: z.coerce.number().int().positive()
});

export type TRemoveTeamMember = z.infer<typeof ZRemoveTeamMember>;

export const ZCreateLinkInvite = z.object({
  roleId: z.number().int().positive()
});

export type TCreateLinkInvite = z.infer<typeof ZCreateLinkInvite>;

export const ZToggleLinkInvite = z.object({
  isRevoked: z.boolean()
});

export type TToggleLinkInvite = z.infer<typeof ZToggleLinkInvite>;

export const ZGetUserAnalytics = z.object({
  userId: z.uuid()
});

export type TGetUserAnalytics = z.infer<typeof ZGetUserAnalytics>;
