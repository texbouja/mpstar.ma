ALTER TABLE "assessment" ADD COLUMN "points_total" double precision DEFAULT 20 NOT NULL;--> statement-breakpoint
ALTER TABLE "assessment" ADD COLUMN "harmonized_min" double precision;--> statement-breakpoint
ALTER TABLE "assessment" ADD COLUMN "harmonized_max" double precision;