import type { TUser } from '@db/types';
import { and, eq } from 'drizzle-orm';
import bcrypt from 'bcrypt';

import * as schema from '@db/schema';
import { db } from '@db/drizzle';

/** Reads of the authentication user row that several services need. */

/**
 * The account behind an address, or `null`.
 *
 * Addresses are stored lowercase by better-auth, so the caller's input is folded
 * here rather than at each call site — one of them would forget.
 */
export async function getUserByEmail(email: string): Promise<TUser | null> {
  try {
    const [row] = await db.select().from(schema.user).where(eq(schema.user.email, email.trim().toLowerCase())).limit(1);

    return row ?? null;
  } catch (error) {
    console.error('getUserByEmail error:', error);
    throw new Error('Failed to look up the account');
  }
}

/**
 * Closes an account, or reopens it.
 *
 * Deactivating is a ban, not a deletion: the person keeps their history, their
 * marks stay attributed, and their mailbox is closed rather than destroyed (the
 * `mail_directory` view carries `active`, so the alignment job removes the
 * mailbox's password and keeps its messages). Reopening is the same gesture in
 * reverse, which a deletion could never be.
 *
 * Sessions are dropped in the same transaction. A ban alone would leave whoever
 * is already signed in signed in — « refuser tout accès » means the cookie in
 * their browser stops working too, not merely that the next sign-in fails.
 */
export async function setUserBanned(userId: string, banned: boolean, reason?: string): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      await tx
        .update(schema.user)
        .set({ banned, banReason: banned ? (reason ?? 'Deactivated by an administrator') : null, banExpires: null })
        .where(eq(schema.user.id, userId));

      if (banned) {
        await tx.delete(schema.session).where(eq(schema.session.userId, userId));
      }
    });
  } catch (error) {
    console.error('setUserBanned error:', error);
    throw new Error('Failed to change the account status');
  }
}

/** Whether an account is closed — read before a screen offers to reopen it. */
export async function isUserBanned(userId: string): Promise<boolean> {
  try {
    const [row] = await db
      .select({ banned: schema.user.banned })
      .from(schema.user)
      .where(eq(schema.user.id, userId))
      .limit(1);

    return Boolean(row?.banned);
  } catch (error) {
    console.error('isUserBanned error:', error);
    throw new Error('Failed to read the account status');
  }
}

/**
 * Corrects the display name on the authentication row.
 *
 * Two rows carry a person's name — `profile.fullname`, which the application
 * reads, and `user.name`, which better-auth owns and which the `mail_directory`
 * view hands to the mail server as the mailbox's display name. Fixing a typo in
 * one and not the other leaves the mistake visible in everyone's inbox.
 */
export async function setUserName(userId: string, name: string): Promise<void> {
  try {
    await db.update(schema.user).set({ name }).where(eq(schema.user.id, userId));
  } catch (error) {
    console.error('setUserName error:', error);
    throw new Error('Failed to update the account name');
  }
}

/** Un compte par son identifiant — lu quand on n'a que le profil sous la main. */
export async function getUserById(userId: string): Promise<TUser | null> {
  try {
    const [row] = await db.select().from(schema.user).where(eq(schema.user.id, userId)).limit(1);

    return row ?? null;
  } catch (error) {
    console.error('getUserById error:', error);
    throw new Error('Failed to look up the account');
  }
}

/**
 * Réécrit le secret d'un compte, et coupe ses sessions.
 *
 * Prend le mot de passe **en clair** et le hache ici : le format d'empreinte
 * appartient à ce paquet, qui porte la configuration de better-auth et la vue
 * lue par le serveur de courrier. Le faire ailleurs mettrait deux endroits
 * d'accord sur un coût bcrypt, jusqu'au jour où ils ne le seraient plus.
 *
 * Le mot de passe vit sur la ligne `account` du fournisseur `credential`, pas
 * sur `user` : c'est cette table que better-auth interroge à la connexion, et
 * c'est elle que la vue `mail_directory` donne au serveur de courrier — un
 * mot de passe régénéré ici ouvre donc aussi la boîte aux lettres.
 *
 * Les sessions tombent dans la même transaction. Régénérer un mot de passe sans
 * cela laisserait entrer qui était déjà entré, ce qui vide le geste de son
 * sens : on le fait précisément quand on ne sait plus qui détient l'ancien.
 */
export async function setUserPassword(userId: string, password: string): Promise<boolean> {
  try {
    // Le coût 10, comme dans `auth/email-password.ts` : c'est la même empreinte
    // que better-auth vérifie à la connexion et que Stalwart lit pour l'IMAP.
    // Un coût différent produirait un hachage que l'un des deux refuserait.
    const passwordHash = await bcrypt.hash(password, 10);

    return await db.transaction(async (tx) => {
      const updated = await tx
        .update(schema.account)
        .set({ password: passwordHash })
        .where(and(eq(schema.account.userId, userId), eq(schema.account.providerId, 'credential')))
        .returning({ id: schema.account.id });

      if (updated.length === 0) return false;

      await tx.delete(schema.session).where(eq(schema.session.userId, userId));

      return true;
    });
  } catch (error) {
    console.error('setUserPasswordHash error:', error);
    throw new Error('Failed to change the password');
  }
}
