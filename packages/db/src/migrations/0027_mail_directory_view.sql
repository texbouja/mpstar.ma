-- The mail server's view of the application's identities.
--
-- Stalwart reads its user directory from here — an SQL directory beside its
-- internal one — so that a person has **one** password: the one they use in the
-- application. Nothing is synchronised and nothing is copied; a password changed
-- in the application is the password of the mailbox at the same instant.
--
-- Written by hand rather than generated: drizzle-kit describes tables, and this
-- is a read surface granted to another program.
--
-- Four filters, and each one was earned:
--
--   * `provider_id = 'credential'` — a visitor who signed in with Google has a
--     row with **no password** (four such rows the day this was written, none
--     with a secret). They must never appear here: there is nothing to
--     authenticate them with, and they have no mailbox.
--   * `@mpstar.ma` — only an address of the house has a mailbox behind it. A
--     student registered with a personal address is not a mail account.
--   * **`role_id <> 3` (not a student)** — the narrow filter, and the one a dry
--     run caught: ten test pupils hold an `@mpstar.ma` address and were created
--     **deliberately without a mailbox**. Without this clause they would all
--     have become valid recipients overnight. A mailbox is for the team.
--   * `NOT banned` — deactivating someone in the application closes their
--     mailbox in the same gesture, because Stalwart stops finding them here.
--
-- `secret` is the bcrypt hash as better-auth writes it (`$2b$10$…`), a format
-- Stalwart reads natively. It is never decrypted, here or there.
CREATE OR REPLACE VIEW mail_directory AS
SELECT DISTINCT
  u.email AS name,
  a.password AS secret,
  COALESCE(NULLIF(u.name, ''), u.email) AS description,
  'individual' AS type,
  u.email AS email,
  (COALESCE(u.banned, false) = false) AS active
FROM "user" u
JOIN account a
  ON a.user_id = u.id
 AND a.provider_id = 'credential'
JOIN organizationmember om
  ON om.profile_id = u.id
 AND om.role_id <> 3
WHERE a.password IS NOT NULL
  AND u.email LIKE '%@mpstar.ma';
--> statement-breakpoint
-- The reading role is created out of band, because a role carries a password and
-- a password does not belong in a repository. Its creation is documented in
-- /opt/mail/COMPTES.md; this grant is idempotent and stays silent when the role
-- is absent, so the migration also runs on a machine that has no mail server.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'stalwart_directory') THEN
    GRANT SELECT ON mail_directory TO stalwart_directory;
  END IF;
END
$$;
