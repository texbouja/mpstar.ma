CREATE TABLE "exam_paper" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now(),
	"organization_id" uuid NOT NULL,
	"slug" varchar(200) NOT NULL,
	"title" varchar(200) NOT NULL,
	"description" text,
	"matiere" varchar(60) NOT NULL,
	"filiere" varchar(20) NOT NULL,
	"concours" varchar(80) NOT NULL,
	"annee" integer NOT NULL,
	"epreuve" varchar(120) NOT NULL,
	"is_published" boolean DEFAULT false NOT NULL,
	"created_by_profile_id" uuid,
	CONSTRAINT "exam_paper_organization_id_slug_unique" UNIQUE("organization_id","slug")
);
--> statement-breakpoint
CREATE TABLE "exam_paper_resource" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now(),
	"exam_paper_id" uuid NOT NULL,
	"kind" varchar(20) NOT NULL,
	"format" varchar(10) NOT NULL,
	"visibility" varchar(20) DEFAULT 'public' NOT NULL,
	"is_published" boolean DEFAULT false NOT NULL,
	"content_html" text,
	"source_markdown" text,
	"file_key" varchar(500),
	"file_size_bytes" bigint,
	CONSTRAINT "exam_paper_resource_exam_paper_id_kind_unique" UNIQUE("exam_paper_id","kind")
);
--> statement-breakpoint
ALTER TABLE "exam_paper" ADD CONSTRAINT "exam_paper_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exam_paper" ADD CONSTRAINT "exam_paper_created_by_profile_id_fkey" FOREIGN KEY ("created_by_profile_id") REFERENCES "public"."profile"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exam_paper_resource" ADD CONSTRAINT "exam_paper_resource_exam_paper_id_fkey" FOREIGN KEY ("exam_paper_id") REFERENCES "public"."exam_paper"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_exam_paper_org_published_annee" ON "exam_paper" USING btree ("organization_id","is_published","annee");--> statement-breakpoint
CREATE INDEX "idx_exam_paper_org_matiere_annee" ON "exam_paper" USING btree ("organization_id","matiere","annee");--> statement-breakpoint
CREATE INDEX "idx_exam_paper_org_filiere_annee" ON "exam_paper" USING btree ("organization_id","filiere","annee");--> statement-breakpoint
CREATE INDEX "idx_exam_paper_org_concours_annee" ON "exam_paper" USING btree ("organization_id","concours","annee");--> statement-breakpoint
CREATE INDEX "idx_exam_paper_resource_exam_paper_id" ON "exam_paper_resource" USING btree ("exam_paper_id");--> statement-breakpoint
-- Free-text search over the inventory. Written by hand because drizzle-kit cannot
-- express a GIN index over a tsvector expression; it is invisible to the snapshot,
-- so a later `db:generate` neither recreates nor drops it.
-- 'french' stems accents and stop-words the way the catalogue is actually written.
CREATE INDEX IF NOT EXISTS "idx_exam_paper_search" ON "exam_paper"
  USING gin (to_tsvector('french', coalesce("title", '') || ' ' || coalesce("description", '')));
