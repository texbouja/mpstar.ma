-- La co-animation : « qui enseigne cette heure » passe d'une colonne à une liaison.
--
-- Le TIPE se tient à deux professeurs dans une seule salle. Une seconde colonne
-- (`co_teacher_profile_id`) aurait tenu jusqu'au premier trio ; garder la
-- colonne *et* la liaison aurait donné deux réponses à la même question.
--
-- **L'ordre de ce fichier est le fond de l'affaire** : les lignes existantes
-- sont reportées dans la liaison AVANT que les colonnes ne disparaissent. Une
-- migration qui laisse tomber la colonne d'abord efface qui enseignait, sans
-- rien dire et sans retour possible.
CREATE TABLE "seance_rule_teacher" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"rule_id" uuid NOT NULL,
	"profile_id" uuid NOT NULL,
	CONSTRAINT "seance_rule_teacher_rule_id_profile_id_unique" UNIQUE("rule_id","profile_id")
);
--> statement-breakpoint
CREATE TABLE "seance_teacher" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"seance_id" uuid NOT NULL,
	"profile_id" uuid NOT NULL,
	CONSTRAINT "seance_teacher_seance_id_profile_id_unique" UNIQUE("seance_id","profile_id")
);
--> statement-breakpoint
ALTER TABLE "seance" DROP CONSTRAINT "seance_teacher_profile_id_fkey";
--> statement-breakpoint
ALTER TABLE "seance_rule" DROP CONSTRAINT "seance_rule_teacher_profile_id_fkey";
--> statement-breakpoint
ALTER TABLE "seance_rule_teacher" ADD CONSTRAINT "seance_rule_teacher_rule_id_fkey" FOREIGN KEY ("rule_id") REFERENCES "public"."seance_rule"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seance_rule_teacher" ADD CONSTRAINT "seance_rule_teacher_profile_fkey" FOREIGN KEY ("profile_id") REFERENCES "public"."profile"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seance_teacher" ADD CONSTRAINT "seance_teacher_seance_id_fkey" FOREIGN KEY ("seance_id") REFERENCES "public"."seance"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seance_teacher" ADD CONSTRAINT "seance_teacher_profile_fkey" FOREIGN KEY ("profile_id") REFERENCES "public"."profile"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_seance_rule_teacher_profile_id" ON "seance_rule_teacher" USING btree ("profile_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_seance_teacher_profile_id" ON "seance_teacher" USING btree ("profile_id" uuid_ops);--> statement-breakpoint
-- Le report, avant toute suppression. `WHERE ... IS NOT NULL` parce qu'une
-- séance posée sans personne devant est un état normal, pas une ligne à
-- fabriquer.
INSERT INTO "seance_teacher" ("seance_id", "profile_id")
SELECT "id", "teacher_profile_id" FROM "seance" WHERE "teacher_profile_id" IS NOT NULL
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "seance_rule_teacher" ("rule_id", "profile_id")
SELECT "id", "teacher_profile_id" FROM "seance_rule" WHERE "teacher_profile_id" IS NOT NULL
ON CONFLICT DO NOTHING;--> statement-breakpoint
ALTER TABLE "seance" DROP COLUMN "teacher_profile_id";--> statement-breakpoint
ALTER TABLE "seance_rule" DROP COLUMN "teacher_profile_id";