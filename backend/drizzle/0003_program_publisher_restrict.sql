ALTER TABLE "program_versions" DROP CONSTRAINT "program_versions_published_by_users_id_fk";
--> statement-breakpoint
ALTER TABLE "program_versions" ADD CONSTRAINT "program_versions_published_by_users_id_fk" FOREIGN KEY ("published_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;