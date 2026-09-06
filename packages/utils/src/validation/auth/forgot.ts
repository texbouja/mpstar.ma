import * as z from 'zod';

/**
 * Deux adresses : celle de la maison dit **qui**, celle du dehors dit **où**.
 *
 * La seconde est exigée parce que le lien ne peut pas partir vers la première —
 * la boîte `@mpstar.ma` s'ouvre avec le mot de passe qu'on vient d'oublier.
 */
export const ForgotPasswordSchema = z.object({
  email: z.email(),
  contactEmail: z.email()
});

export type TForgotPassword = z.infer<typeof ForgotPasswordSchema>;
