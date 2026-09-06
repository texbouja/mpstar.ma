import type { TCreateTeamMember, TSetTeacherClasses, TUpdateTeamMember } from '@cio/utils/validation/organization';
import { requiresOutsideAddress } from '@cio/utils/validation/organization';
import {
  countActiveAdmins,
  countSubjectsInOrg,
  getOrganizationById,
  getOrganizationMemberIdByOrgAndProfile,
  insertOrganizationMembersOnConflictDoNothing,
  setTeacherSubjects,
  updateTeamMemberRole
} from '@cio/db/queries/organization';
import { auth } from '@cio/db/auth';
import {
  getProfileById,
  getUserByEmail,
  getUserById,
  setUserPassword,
  markEmailVerified,
  setUserBanned,
  setUserName,
  updateProfile
} from '@cio/db/queries/auth';
import { enqueueMailDirectoryAlign } from '@cio/jobs';
import { getAppBaseUrl } from '@cio/core/config/dashboard-url';
import { setTeacherClasses } from '@cio/db/queries/cohort';

import { randomInt } from 'node:crypto';

import { isProtectedAccount } from '@cio/core/config/env';
import { ROLE } from '@cio/utils/constants';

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
 * L'alphabet du mot de passe initial.
 *
 * Ni `O` ni `0`, ni `l` ni `1` ni `I` : ce mot de passe est fait pour être **lu
 * à voix haute ou recopié d'un papier**, et une ambiguïté de glyphe s'y paie
 * d'un appel au secrétariat.
 */
const PASSWORD_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';

/**
 * Un mot de passe initial tiré au hasard.
 *
 * Il l'était auparavant constant — `12345678` — parce qu'il devait pouvoir se
 * transmettre de vive voix. Cette raison tombe : l'administrateur le lit à
 * l'écran au moment où il le remet, et n'a donc pas besoin de le connaître
 * d'avance. Un secret partagé par toute la maison n'en était pas un.
 *
 * `randomInt` et non `Math.random` : la seconde est prévisible, et prévoir le
 * mot de passe d'un collègue créé ce matin suffirait à entrer.
 */
function generatePassword(length = 12): string {
  let password = '';

  for (let index = 0; index < length; index += 1) {
    password += PASSWORD_ALPHABET[randomInt(PASSWORD_ALPHABET.length)];
  }

  return password;
}

interface CreatedTeamMember {
  userId: string;
  email: string;
  fullname: string;
  roleId: number;
  /**
   * Le mot de passe initial, **rendu une seule fois**.
   *
   * C'est la seule occasion de le lire : la base n'en garde qu'une empreinte
   * bcrypt. L'écran le montre pour que l'administrateur le remette en main
   * propre — ce qui est la voie normale quand aucune adresse du dehors n'a été
   * fournie.
   */
  password: string;
  /** True when a personal address was given and the notification went out. */
  notified: boolean;
}

/**
 * Réinscrit un compte qui existait déjà, sans en fabriquer un second.
 *
 * Le mot de passe est renouvelé plutôt que conservé : personne ne se souvient
 * de celui d'un compte parti, et le rendre ici est la seule occasion de le lire.
 */
async function reattachTeamMember(
  organizationId: string,
  userId: string,
  email: string,
  data: TCreateTeamMember
): Promise<CreatedTeamMember> {
  const password = generatePassword();

  await setUserPassword(userId, password);
  await markEmailVerified(userId);
  await updateProfile(userId, { fullname: data.fullname, contactEmail: data.contactEmail || email });
  await insertOrganizationMembersOnConflictDoNothing([
    { organizationId, profileId: userId, email, roleId: data.roleId, verified: true }
  ]);
  await setTeacherSubjects(organizationId, userId, data.subjectIds);
  await enqueueMailDirectoryAlign({ userId });

  return { userId, email, fullname: data.fullname, roleId: data.roleId, password, notified: false };
}

/**
 * Refuse un compte qui écrit sans voie de retour à lui.
 *
 * STAFF et ADMIN touchent aux données des élèves ; leur seule voie de
 * récupération ne peut pas être l'administrateur, puisque c'est parfois
 * l'administrateur lui-même qui a perdu son mot de passe.
 */
function requireOutsideAddressForRole(roleId: number, contactEmail: string | undefined, houseEmail: string) {
  if (!requiresOutsideAddress(roleId)) return;

  const outside = contactEmail && contactEmail.trim().toLowerCase() !== houseEmail.toLowerCase();

  if (!outside) {
    throw new AppError(
      'This role needs a personal address outside the house',
      ErrorCodes.ORG_TEAM_OUTSIDE_ADDRESS_REQUIRED,
      400,
      'contactEmail'
    );
  }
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

  // **Une adresse protégée n'est pas ouvrable depuis ici.** C'est la garde qui
  // manquait : une boîte fabriquée à la main sur le serveur de courrier est
  // invisible de l'application, et lui ouvrir un compte de plateforme écrase
  // son mot de passe par l'alignement, en silence. Lister ces adresses dans
  // `PROTECTED_ACCOUNT_EMAILS` est le geste qui l'empêche.
  if (isProtectedAccount(email)) {
    throw new AppError(
      'This address is protected and cannot be opened from here',
      ErrorCodes.ORG_MEMBER_PROTECTED,
      403,
      'localPart'
    );
  }

  requireOutsideAddressForRole(data.roleId, data.contactEmail, email);

  // Un compte peut exister sans appartenir à cette organisation : « supprimer »
  // un membre retire son appartenance, pas son compte — pour que ses notes
  // restent attribuées et sa boîte aux lettres vivante. Le refuser au motif
  // qu'« il existe » rendait alors l'adresse inutilisable à jamais, alors que
  // l'écran venait de dire qu'elle était libre.
  //
  // On le **rattache** donc : nouvelle appartenance, mot de passe neuf, boîte
  // réalignée. C'est ce que veut dire réinscrire quelqu'un qui était parti.
  const existing = await getUserByEmail(email);

  if (existing) {
    const alreadyHere = await getOrganizationMemberIdByOrgAndProfile(organizationId, existing.id);

    if (alreadyHere) {
      throw new AppError('This address is already taken', ErrorCodes.ORG_TEAM_EMAIL_EXISTS, 409, 'localPart');
    }

    return reattachTeamMember(organizationId, existing.id, email, data);
  }

  // better-auth writes the user, its bcrypt credential and — through the user
  // create hook — the profile. Going around it would produce an account that
  // cannot sign in, which is worse than no account.
  const password = generatePassword();

  const created = await auth.api.signUpEmail({
    body: { name: data.fullname, email, password }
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

  // **Aucun courriel ne part d'ici.** L'invitation est devenue un geste de
  // l'administrateur, posé une fois les corrections faites : envoyer à la
  // création reviendrait à annoncer un compte dont le nom est peut-être encore
  // mal orthographié, et le mot de passe annoncé serait périmé au premier
  // « Inviter ».
  const notified = false;

  return { userId, email, fullname: data.fullname, roleId: data.roleId, password, notified };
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

  // La même garde à l'édition qu'à la création : promouvoir un tuteur en STAFF
  // sans lui demander d'adresse du dehors contournerait la règle par la porte
  // de derrière.
  //
  // Champ absent de la requête : c'est l'adresse **enregistrée** qui compte, et
  // non celle du compte — la lire au mauvais endroit refuserait une simple
  // correction de nom sur un membre parfaitement en règle.
  if (account?.email) {
    const stored = await getProfileById(profileId);
    const claimed = data.contactEmail === undefined ? (stored?.contactEmail ?? undefined) : data.contactEmail;
    requireOutsideAddressForRole(data.roleId, claimed ?? undefined, account.email);
  }
  const contactEmail =
    data.contactEmail === undefined ? {} : { contactEmail: data.contactEmail || account?.email || null };

  // Retirer son rôle au dernier administrateur ferme la porte de l'intérieur.
  await requireNotLastAdmin(organizationId, profileId, { staysAdmin: data.roleId === ROLE.ADMIN });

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
/**
 * Les mêmes gardes que la suppression, pour la fermeture et la rétrogradation.
 *
 * Fermer le compte du dernier administrateur ou lui retirer son rôle enferme
 * l'organisation aussi sûrement que le supprimer : plus personne pour nommer
 * qui que ce soit. Un compte protégé, lui, ne se ferme pas d'ici du tout —
 * c'est le compte de dernier recours, et le rendre inutilisable par
 * l'interface reviendrait à le supprimer.
 */
async function requireNotLastAdmin(organizationId: string, profileId: string, options: { staysAdmin: boolean }) {
  const account = await getUserById(profileId);

  if (isProtectedAccount(account?.email)) {
    throw new AppError('This account is protected', ErrorCodes.ORG_MEMBER_PROTECTED, 403);
  }

  if (options.staysAdmin) return;

  const membership = await getOrganizationMemberIdByOrgAndProfile(organizationId, profileId);
  if (!membership) return;

  const remaining = await countActiveAdmins(organizationId, profileId);

  if (remaining === 0) {
    throw new AppError('An organization keeps at least one administrator', ErrorCodes.ORG_LAST_ADMIN, 409);
  }
}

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

  // Rouvrir un compte n'enferme personne : la garde ne porte que sur la fermeture.
  if (!active) {
    await requireNotLastAdmin(organizationId, profileId, { staysAdmin: false });
  }

  await setUserBanned(profileId, !active);

  await enqueueMailDirectoryAlign({ userId: profileId });

  return { profileId, active };
}

/**
 * Régénère le mot de passe d'un membre, et le rend une seule fois.
 *
 * C'est la voie de retour de celui qui n'a pas d'adresse du dehors : il ne peut
 * pas recevoir de lien de réinitialisation — il ne pourrait pas le lire, sa
 * boîte s'ouvrant avec le mot de passe qu'il a justement oublié —, alors
 * l'administrateur lui en fabrique un et le lui remet en main propre.
 *
 * La table ne garde jamais que l'empreinte : cet appel est la seule occasion de
 * lire le mot de passe, et l'écran la seule à le montrer.
 */
export async function regenerateTeamMemberPasswordService(
  organizationId: string,
  profileId: string,
  actorId: string
): Promise<{ profileId: string; password: string }> {
  // **Un compte protégé garde ce bouton, et c'est délibéré.** La protection
  // interdit de le supprimer, de le fermer ou de le rétrograder — pas de lui
  // rendre la main. Le lui refuser transformerait le compte de dernier recours
  // en compte perdu au premier mot de passe égaré, ce qui est exactement
  // l'inverse du but.

  if (profileId === actorId) {
    throw new AppError('Change your own password from your account settings', ErrorCodes.ORG_MEMBER_SELF_ACTION, 400);
  }

  const membership = await getOrganizationMemberIdByOrgAndProfile(organizationId, profileId);
  if (!membership) {
    throw new AppError('This person is not a member of this organization', ErrorCodes.ORG_MEMBER_NOT_FOUND, 404);
  }

  const password = generatePassword();

  const written = await setUserPassword(profileId, password);
  if (!written) {
    throw new AppError('This account has no password to change', ErrorCodes.ORG_MEMBER_NOT_FOUND, 404);
  }

  // La boîte aux lettres suit : le serveur de courrier lit la même empreinte, et
  // la laisser en arrière donnerait deux mots de passe à une seule personne.
  await enqueueMailDirectoryAlign({ userId: profileId });

  return { profileId, password };
}

/**
 * Invite un membre : un mot de passe neuf, et le message qui le porte.
 *
 * Les deux ensemble, et c'est forcé : la base ne garde qu'une empreinte, donc
 * le mot de passe montré à la création ne peut plus être renvoyé. Inviter, c'est
 * donc nécessairement en fabriquer un nouveau — ce qui a l'avantage de rendre le
 * geste répétable, quand un message s'est perdu.
 *
 * **Sans adresse du dehors, rien ne part** : l'écran n'offre alors pas le
 * bouton, et cette garde est la seconde ligne, pour l'appel direct.
 */
export async function inviteTeamMemberService(
  organizationId: string,
  profileId: string
): Promise<{ profileId: string; sentTo: string; password: string }> {
  const membership = await getOrganizationMemberIdByOrgAndProfile(organizationId, profileId);
  if (!membership) {
    throw new AppError('This person is not a member of this organization', ErrorCodes.ORG_MEMBER_NOT_FOUND, 404);
  }

  const organization = await getOrganizationById(organizationId);
  const account = await getUserById(profileId);
  const profile = await getProfileById(profileId);

  if (!organization || !account?.email) {
    throw new AppError('Account not found', ErrorCodes.ORG_MEMBER_NOT_FOUND, 404);
  }

  const contactEmail = profile?.contactEmail?.trim().toLowerCase();
  const isOutside = Boolean(contactEmail) && contactEmail !== account.email.trim().toLowerCase();

  if (!isOutside) {
    throw new AppError(
      'This member has no personal address to write to',
      ErrorCodes.ORG_TEAM_OUTSIDE_ADDRESS_REQUIRED,
      400,
      'contactEmail'
    );
  }

  const password = generatePassword();
  const written = await setUserPassword(profileId, password);

  if (!written) {
    throw new AppError('This account has no password to change', ErrorCodes.ORG_MEMBER_NOT_FOUND, 404);
  }

  await enqueueMailDirectoryAlign({ userId: profileId });

  await enqueueTransactionalEmail('teamMemberCreated', {
    to: contactEmail!,
    fields: {
      fullname: profile?.fullname ?? account.name ?? account.email,
      email: account.email,
      temporaryPassword: password,
      orgName: organization.name,
      loginLink: `${getAppBaseUrl()}/login`
    },
    from: 'MPStar <noreply@mpstar.ma>',
    subject: 'Your MPStar account is open',
    // Chaque invitation porte un mot de passe neuf : la déduplication doit donc
    // laisser passer la seconde, sans quoi un message perdu le resterait.
    idempotencyKey: `team-member-invited:${profileId}:${Date.now()}`
  });

  // Le mot de passe est rendu **en plus** d'être envoyé. Un courriel se perd,
  // atterrit dans les indésirables, ou arrive quand la personne est en cours ;
  // l'administrateur doit pouvoir le lire et le transmettre autrement sans
  // avoir à en fabriquer un troisième.
  return { profileId, sentTo: contactEmail!, password };
}

/** Ce qu'un enseignant tient — l'ensemble entier, la fiche faisant foi. */
export async function setTeamMemberClassesService(
  organizationId: string,
  profileId: string,
  data: TSetTeacherClasses
): Promise<{ profileId: string; assignments: TSetTeacherClasses['assignments'] }> {
  const membership = await getOrganizationMemberIdByOrgAndProfile(organizationId, profileId);
  if (!membership) {
    throw new AppError('This person is not a member of this organization', ErrorCodes.ORG_MEMBER_NOT_FOUND, 404);
  }

  await setTeacherClasses(organizationId, profileId, data.assignments);

  return { profileId, assignments: data.assignments };
}
