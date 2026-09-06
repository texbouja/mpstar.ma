import type { TCreateTeamMember, TUpdateTeamMember } from '@cio/utils/validation/organization';
import {
  countSubjectsInOrg,
  getOrganizationById,
  getOrganizationMemberIdByOrgAndProfile,
  insertOrganizationMembersOnConflictDoNothing,
  setTeacherSubjects,
  updateTeamMemberRole
} from '@cio/db/queries/organization';
import { auth } from '@cio/db/auth';
import {
  getUserByEmail,
  getUserById,
  markEmailVerified,
  setUserBanned,
  setUserName,
  updateProfile
} from '@cio/db/queries/auth';
import { enqueueMailDirectoryAlign } from '@cio/jobs';
import { getAppBaseUrl } from '@cio/core/config/dashboard-url';

import { AppError, ErrorCodes } from '@api/utils/errors';
import { enqueueTransactionalEmail } from '@api/services/jobs';

/**
 * Opening an account for a colleague, active on the spot.
 *
 * The invitation flow stays beside this one and answers a different need: it is
 * for someone who already has an address and will choose their own password.
 * This is for the house's own staff — they are given an address of the house,
 * and they can sign in a minute later.
 *
 * **ADMIN only**, like every other team route: seeing and staffing the team is
 * not something the scolarité does, and `audience:manage` — which STAFF and
 * TUTOR hold — is about pupils.
 */

/**
 * The password every account is opened with.
 *
 * Deliberately weak, deliberately known, and deliberately said out loud in the
 * message that carries it: an account created by somebody else has a first
 * password that somebody else knows. It protects nothing until the person
 * changes it, which the screen and the email both insist upon. The alternative —
 * a strong random password nobody can transmit safely — would be typed into a
 * chat window and be no better.
 */
const INITIAL_PASSWORD = '12345678';

interface CreatedTeamMember {
  userId: string;
  email: string;
  fullname: string;
  roleId: number;
  /** True when a personal address was given and the notification went out. */
  notified: boolean;
}

/**
 * Creates the account, its membership, what it teaches, and its mailbox.
 *
 * The mailbox is **not** opened inline: a job carries it. The application's
 * write must not fail because the mail server is slow, and a retry belongs to
 * the queue. The reconciliation sweep catches whatever the job misses.
 */
export async function createTeamMemberService(
  organizationId: string,
  data: TCreateTeamMember
): Promise<CreatedTeamMember> {
  const organization = await getOrganizationById(organizationId);
  if (!organization) {
    throw new AppError('Organization not found', ErrorCodes.ORGANIZATION_NOT_FOUND, 404);
  }

  const domain = organization.siteName ? `${organization.siteName}.ma` : null;
  const mailDomain = process.env.STALWART_MAIL_DOMAIN ?? domain;

  if (!mailDomain) {
    throw new AppError('No mail domain is configured', ErrorCodes.ORGANIZATION_NOT_FOUND, 400);
  }

  const email = `${data.localPart}@${mailDomain}`;

  if (data.subjectIds.length > 0) {
    const known = await countSubjectsInOrg(organizationId, data.subjectIds);

    if (known !== data.subjectIds.length) {
      throw new AppError(
        'One of the subjects does not belong to this organization',
        ErrorCodes.SUBJECT_NOT_FOUND,
        404,
        'subjectIds'
      );
    }
  }

  const existing = await getUserByEmail(email);
  if (existing) {
    throw new AppError('This address is already taken', ErrorCodes.ORG_TEAM_EMAIL_EXISTS, 409, 'localPart');
  }

  // better-auth writes the user, its bcrypt credential and — through the user
  // create hook — the profile. Going around it would produce an account that
  // cannot sign in, which is worse than no account.
  const created = await auth.api.signUpEmail({
    body: { name: data.fullname, email, password: INITIAL_PASSWORD }
  });

  const userId = created.user.id;

  // An account nobody verified opens on a blocking modal the person cannot pass
  // without a mailbox they cannot yet read. Created here means verified here.
  await markEmailVerified(userId);

  // L'adresse personnelle est **conservée**, et pas seulement utilisée pour
  // prévenir. Sans cela, on la retapait à chaque fois qu'il fallait joindre
  // quelqu'un dont la boîte de la maison n'a jamais été ouverte.
  //
  // À défaut, c'est l'adresse de la maison qui fait office : personne ne reste
  // sans adresse de contact, et le code qui cherche où écrire n'a jamais à
  // traiter le cas « aucune ».
  await updateProfile(userId, { contactEmail: data.contactEmail || email });

  await insertOrganizationMembersOnConflictDoNothing([
    { organizationId, profileId: userId, email, roleId: data.roleId, verified: true }
  ]);

  await setTeacherSubjects(organizationId, userId, data.subjectIds);

  await enqueueMailDirectoryAlign({ userId });

  // **Prévenir demande une adresse du dehors.** Envoyer le message d'ouverture
  // vers la boîte qu'il vient d'ouvrir enfermerait le mot de passe derrière
  // lui-même : on ne peut pas lire la boîte sans le mot de passe que le message
  // contient.
  const outsideAddress = data.contactEmail && data.contactEmail !== email ? data.contactEmail : null;
  const notified = outsideAddress !== null;

  if (outsideAddress) {
    await enqueueTransactionalEmail('teamMemberCreated', {
      to: outsideAddress,
      fields: {
        fullname: data.fullname,
        email,
        temporaryPassword: INITIAL_PASSWORD,
        orgName: organization.name,
        loginLink: `${getAppBaseUrl()}/login`
      },
      from: 'MPStar <noreply@mpstar.ma>',
      subject: 'Your MPStar account is open',
      idempotencyKey: `team-member-created:${userId}`
    });
  }

  return { userId, email, fullname: data.fullname, roleId: data.roleId, notified };
}

/**
 * Corrects a member after the fact — the name, the role, the subjects.
 *
 * The address is deliberately absent. It is the login, the mailbox and the
 * identity the mail server knows; changing it would strand a mailbox under the
 * old name and break every message already sent to it. A wrong address is
 * repaired by closing the account and opening another.
 *
 * The name is written in **two** places: `profile.fullname`, which the
 * application reads, and `user.name`, which the mail directory hands to the
 * server as the mailbox display name. Then the mailbox is realigned, so a typo
 * corrected here stops showing in everyone's inbox.
 */
export async function updateTeamMemberService(
  organizationId: string,
  profileId: string,
  data: TUpdateTeamMember
): Promise<{
  profileId: string;
  fullname: string;
  roleId: number;
  subjectIds: string[];
  contactEmail: string | null;
}> {
  const membership = await getOrganizationMemberIdByOrgAndProfile(organizationId, profileId);
  if (!membership) {
    throw new AppError('This person is not a member of this organization', ErrorCodes.ORG_MEMBER_NOT_FOUND, 404);
  }

  if (data.subjectIds.length > 0) {
    const known = await countSubjectsInOrg(organizationId, data.subjectIds);

    if (known !== data.subjectIds.length) {
      throw new AppError(
        'One of the subjects does not belong to this organization',
        ErrorCodes.SUBJECT_NOT_FOUND,
        404,
        'subjectIds'
      );
    }
  }

  // `undefined` laisse l'adresse telle quelle ; vidée, elle retombe sur
  // l'adresse du compte plutôt que sur rien — la maison sert d'adresse de
  // contact à qui n'en déclare pas d'autre.
  const account = await getUserById(profileId);
  const contactEmail =
    data.contactEmail === undefined ? {} : { contactEmail: data.contactEmail || account?.email || null };

  await updateProfile(profileId, { fullname: data.fullname, ...contactEmail });
  await setUserName(profileId, data.fullname);

  const roleUpdated = await updateTeamMemberRole(organizationId, profileId, data.roleId);
  if (!roleUpdated) {
    throw new AppError('This member cannot be edited here', ErrorCodes.ORG_MEMBER_NOT_FOUND, 404);
  }

  await setTeacherSubjects(organizationId, profileId, data.subjectIds);

  await enqueueMailDirectoryAlign({ userId: profileId });

  return {
    profileId,
    fullname: data.fullname,
    roleId: data.roleId,
    subjectIds: data.subjectIds,
    contactEmail: data.contactEmail || null
  };
}

/**
 * Closes a colleague's account, or reopens it.
 *
 * Three things happen at once, and the order matters: the ban is written, the
 * sessions are dropped in the same transaction, and the mailbox follows through
 * the alignment job. Anything less leaves a way in — a live cookie, or a mailbox
 * that still answers on IMAP with a password the application no longer honours.
 *
 * Never a deletion. The person's marks, their comments and their messages stay
 * where they are, attributed to them; the mailbox keeps its messages and merely
 * loses its password. Reopening is one call, which is the whole reason to
 * deactivate rather than delete.
 */
export async function setTeamMemberActiveService(
  organizationId: string,
  profileId: string,
  active: boolean,
  actorId: string
): Promise<{ profileId: string; active: boolean }> {
  if (profileId === actorId) {
    throw new AppError('You cannot deactivate your own account', ErrorCodes.ORG_MEMBER_SELF_ACTION, 400);
  }

  const membership = await getOrganizationMemberIdByOrgAndProfile(organizationId, profileId);
  if (!membership) {
    throw new AppError('This person is not a member of this organization', ErrorCodes.ORG_MEMBER_NOT_FOUND, 404);
  }

  await setUserBanned(profileId, !active);

  await enqueueMailDirectoryAlign({ userId: profileId });

  return { profileId, active };
}
