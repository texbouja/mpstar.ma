import * as schema from '@db/schema';
import bcrypt from 'bcrypt';

import { db, eq } from '@db/drizzle';
import { type BetterAuthOptions } from 'better-auth';
import { sendEmail } from '@cio/email';

/**
 * Configuration for the email and password options
 * @see https://www.better-auth.com/docs/authentication/email-password
 */
export const config: BetterAuthOptions['emailAndPassword'] = {
  enabled: true,
  password: {
    hash: async (password) => {
      return await bcrypt.hash(password, 10);
    },
    verify: async ({ hash, password }) => {
      return await bcrypt.compare(password, hash);
    }
  },
  sendResetPassword: sendResetPassword,
  onPasswordReset: onPasswordReset
};

/**
 * Types for the email and password options
 */
type ResetPasswordOptions = Parameters<
  NonNullable<NonNullable<BetterAuthOptions['emailAndPassword']>['sendResetPassword']>
>[0];
type OnPasswordResetEmail = Parameters<
  NonNullable<NonNullable<BetterAuthOptions['emailAndPassword']>['onPasswordReset']>
>[0];

/**
 * Envoie le lien de réinitialisation — **à l'adresse du dehors, jamais à celle
 * de la maison.**
 *
 * Ce fut longtemps l'inverse, et c'était une boucle fermée : le lien partait
 * vers `user.email`, c'est-à-dire vers la boîte `@mpstar.ma`, qui s'ouvre avec
 * le mot de passe que la personne vient précisément d'oublier. Le message
 * arrivait donc dans une boîte que son destinataire ne pouvait pas lire.
 *
 * Sans adresse du dehors, rien n'est envoyé : la voie de retour passe alors par
 * l'administrateur, qui régénère un mot de passe et le remet en main propre.
 * Échouer en silence est ici le bon comportement — dire « cette personne n'a pas
 * d'adresse secondaire » à qui demande une réinitialisation renseignerait un
 * inconnu sur un compte qui n'est pas le sien.
 */
async function sendResetPassword(options: ResetPasswordOptions) {
  const { user, url } = options;

  const [profile] = await db.select().from(schema.profile).where(eq(schema.profile.id, user.id)).limit(1);
  if (!profile) {
    throw new Error('Profile not found');
  }

  const contactEmail = profile.contactEmail?.trim().toLowerCase();
  const isOutside = Boolean(contactEmail) && contactEmail !== user.email.trim().toLowerCase();

  if (!isOutside) {
    console.warn('sendResetPassword: no outside address, nothing sent', { userId: user.id });

    return;
  }

  await sendEmail('forgotPassword', {
    to: contactEmail!,
    fields: {
      name: profile.fullname,
      email: user.email,
      link: url
    }
  });
}

async function onPasswordReset(options: OnPasswordResetEmail) {
  const { user } = options;

  const [profile] = await db.select().from(schema.profile).where(eq(schema.profile.id, user.id)).limit(1);
  if (!profile) {
    throw new Error('Profile not found');
  }

  // La confirmation part au même endroit que le lien : l'annoncer dans une
  // boîte que la personne ne relève pas ne prévient personne.
  const contactEmail = profile.contactEmail?.trim().toLowerCase();

  await sendEmail('onPasswordReset', {
    to: contactEmail || user.email,
    fields: {
      name: profile.fullname
    }
  });
}
