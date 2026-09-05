-- The alignment job needs to read this view by user id, and the view is the one
-- place that says who has a mailbox. Restating its three rules in TypeScript
-- would give the same fact two definitions, which is exactly the drift the whole
-- bridge exists to prevent — so the id is added here rather than the rules
-- copied elsewhere.
--
-- Appended at the end: `CREATE OR REPLACE VIEW` accepts new trailing columns and
-- refuses anything else, so the reading role's grant survives untouched.
CREATE OR REPLACE VIEW mail_directory AS
SELECT DISTINCT
  u.email AS name,
  a.password AS secret,
  COALESCE(NULLIF(u.name, ''), u.email) AS description,
  'individual' AS type,
  u.email AS email,
  (COALESCE(u.banned, false) = false) AS active,
  u.id AS user_id
FROM "user" u
JOIN account a
  ON a.user_id = u.id
 AND a.provider_id = 'credential'
JOIN organizationmember om
  ON om.profile_id = u.id
 AND om.role_id <> 3
WHERE a.password IS NOT NULL
  AND u.email LIKE '%@mpstar.ma';
