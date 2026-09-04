ALTER TABLE "seance" ALTER COLUMN "starts_local" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "seance" ALTER COLUMN "ends_local" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "seance" DROP COLUMN "starts_at";--> statement-breakpoint
ALTER TABLE "seance" DROP COLUMN "ends_at";