CREATE TABLE "coefficient_grid" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now(),
	"organization_id" uuid NOT NULL,
	"name" varchar(150) NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "coefficient_grid_organization_id_name_unique" UNIQUE("organization_id","name")
);
--> statement-breakpoint
CREATE TABLE "coefficient_grid_entry" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"grid_id" uuid NOT NULL,
	"subject_id" uuid NOT NULL,
	"coefficient" double precision NOT NULL,
	CONSTRAINT "coefficient_grid_entry_grid_id_subject_id_unique" UNIQUE("grid_id","subject_id")
);
--> statement-breakpoint
ALTER TABLE "coefficient_grid" ADD CONSTRAINT "coefficient_grid_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coefficient_grid_entry" ADD CONSTRAINT "coefficient_grid_entry_grid_id_fkey" FOREIGN KEY ("grid_id") REFERENCES "public"."coefficient_grid"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coefficient_grid_entry" ADD CONSTRAINT "coefficient_grid_entry_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subject"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_coefficient_grid_organization_id" ON "coefficient_grid" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "idx_coefficient_grid_entry_grid_id" ON "coefficient_grid_entry" USING btree ("grid_id");