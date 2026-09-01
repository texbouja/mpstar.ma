-- The STAFF role (scolarité) is a data row, not a schema change: `role` already
-- has the shape it needs. A generated migration would diff the schema and find
-- nothing to emit, so this file is hand-written.
--
-- `ON CONFLICT (id) DO NOTHING` makes the insert idempotent across repeated
-- deploys and across environments that seeded the row a different way.
INSERT INTO "public"."role" ("id", "type", "description") VALUES
  (4, 'STAFF', 'Scolarité — planification et agrégation des notes, sans droit sur le contenu pédagogique')
ON CONFLICT (id) DO NOTHING;
