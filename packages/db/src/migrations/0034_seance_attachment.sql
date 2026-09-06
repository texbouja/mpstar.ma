CREATE TABLE "seance_attachment" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"seance_id" uuid NOT NULL,
	"kind" varchar(10) NOT NULL,
	"asset_id" uuid,
	"url" text,
	"title" varchar(240) NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_by_profile_id" uuid,
	"byte_size" bigint,
	"mime_type" text
);
--> statement-breakpoint
ALTER TABLE "seance_attachment" ADD CONSTRAINT "seance_attachment_seance_id_fkey" FOREIGN KEY ("seance_id") REFERENCES "public"."seance"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seance_attachment" ADD CONSTRAINT "seance_attachment_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "public"."assets"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seance_attachment" ADD CONSTRAINT "seance_attachment_created_by_profile_id_fkey" FOREIGN KEY ("created_by_profile_id") REFERENCES "public"."profile"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_seance_attachment_seance_id" ON "seance_attachment" USING btree ("seance_id" uuid_ops);