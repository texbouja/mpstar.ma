import { auth } from '@cio/db/auth';
import { getProfileById, getUserByEmail } from '@cio/db/queries/auth';

/**
 * La demande de réinitialisation, vérifiée sur l'adresse du dehors.
 *
 * Better Auth expose déjà `request-password-reset` : donner une adresse de
 * connexion suffit à faire partir un lien. Ici on en demande **deux**, et elles
 * doivent s'accorder — l'adresse de la maison et l'adresse personnelle
 * enregistrée.
 *
 * Ce n'est pas une garde contre le vol de compte : le lien part de toute façon
 * chez la personne légitime. C'est une garde contre le **harcèlement** — la
 * liste des professeurs d'un lycée est publique, et sans cela n'importe qui
 * pourrait faire pleuvoir des courriels de réinitialisation sur trente-trois
 * boîtes personnelles.
 *
 * **La réponse est toujours la même**, que le compte existe, que les adresses
 * s'accordent ou non. Distinguer les cas dirait à un inconnu si telle personne a
 * un compte chez nous et à quelle adresse elle se fait joindre.
 */
export async function requestPasswordResetService(input: {
  email: string;
  contactEmail: string;
  redirectTo: string;
}): Promise<void> {
  const login = input.email.trim().toLowerCase();
  const claimed = input.contactEmail.trim().toLowerCase();

  const user = await getUserByEmail(login);
  if (!user) return;

  const profile = await getProfileById(user.id);
  const known = profile?.contactEmail?.trim().toLowerCase();

  // Une adresse de contact égale à l'adresse de connexion n'est pas une adresse
  // du dehors : elle ne peut pas recevoir ce lien, sa boîte s'ouvrant avec le
  // mot de passe oublié. Ces comptes-là passent par l'administrateur.
  if (!known || known === login || known !== claimed) return;

  await auth.api.requestPasswordReset({
    body: { email: user.email, redirectTo: input.redirectTo }
  });
}
