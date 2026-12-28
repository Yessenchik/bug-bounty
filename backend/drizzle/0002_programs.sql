CREATE TYPE "public"."asset_type" AS ENUM('web', 'api', 'wildcard', 'ip_range', 'android', 'ios', 'other');--> statement-breakpoint
CREATE TYPE "public"."program_status" AS ENUM('draft', 'active', 'paused', 'closed');--> statement-breakpoint
CREATE TYPE "public"."program_visibility" AS ENUM('public', 'private');--> statement-breakpoint
CREATE TYPE "public"."severity" AS ENUM('low', 'medium', 'high', 'critical', 'exceptional');--> statement-breakpoint
CREATE TYPE "public"."test_method" AS ENUM('manual_testing', 'automated_scanning', 'authenticated_testing', 'source_code_review', 'denial_of_service', 'social_engineering', 'physical_access', 'data_exfiltration', 'brute_force', 'public_disclosure_before_fix');--> statement-breakpoint
CREATE TABLE "organization_members" (
	"organization_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "organization_members_organization_id_user_id_pk" PRIMARY KEY("organization_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "organizations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" jsonb NOT NULL,
	"bin" char(12),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "organizations_bin_unique" UNIQUE("bin"),
	CONSTRAINT "organizations_bin_digits" CHECK ("organizations"."bin" ~ '^[0-9]{12}$')
);
--> statement-breakpoint
CREATE TABLE "program_assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"version_id" uuid NOT NULL,
	"position" smallint NOT NULL,
	"type" "asset_type" NOT NULL,
	"identifier" varchar(500) NOT NULL,
	"in_scope" boolean NOT NULL,
	"tier" smallint,
	"max_severity" "severity",
	"instructions" jsonb,
	CONSTRAINT "program_assets_tier_range" CHECK ("program_assets"."tier" between 1 and 3),
	CONSTRAINT "program_assets_out_of_scope_no_tier" CHECK ("program_assets"."in_scope" or "program_assets"."tier" is null)
);
--> statement-breakpoint
CREATE TABLE "program_rewards" (
	"version_id" uuid NOT NULL,
	"tier" smallint NOT NULL,
	"severity" "severity" NOT NULL,
	"min_tiyn" bigint NOT NULL,
	"max_tiyn" bigint NOT NULL,
	CONSTRAINT "program_rewards_version_id_tier_severity_pk" PRIMARY KEY("version_id","tier","severity"),
	CONSTRAINT "program_rewards_tier_range" CHECK ("program_rewards"."tier" between 1 and 3),
	CONSTRAINT "program_rewards_amounts" CHECK ("program_rewards"."min_tiyn" >= 0 and "program_rewards"."min_tiyn" <= "program_rewards"."max_tiyn")
);
--> statement-breakpoint
CREATE TABLE "program_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"program_id" uuid NOT NULL,
	"version_no" integer NOT NULL,
	"title" jsonb NOT NULL,
	"summary" jsonb NOT NULL,
	"rules" jsonb NOT NULL,
	"safe_harbor" jsonb NOT NULL,
	"allowed_methods" "test_method"[] DEFAULT '{}' NOT NULL,
	"forbidden_methods" "test_method"[] DEFAULT '{}' NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone,
	"change_note" text,
	"content_sha256" char(64),
	"published_at" timestamp with time zone,
	"published_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "program_versions_no_positive" CHECK ("program_versions"."version_no" > 0),
	CONSTRAINT "program_versions_published_has_hash" CHECK (("program_versions"."published_at" is null) = ("program_versions"."content_sha256" is null)),
	CONSTRAINT "program_versions_ends_after_start" CHECK ("program_versions"."ends_at" is null or "program_versions"."ends_at" > "program_versions"."starts_at"),
	CONSTRAINT "program_versions_hash_hex" CHECK ("program_versions"."content_sha256" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
CREATE TABLE "programs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(64) NOT NULL,
	"organization_id" uuid NOT NULL,
	"visibility" "program_visibility" DEFAULT 'public' NOT NULL,
	"status" "program_status" DEFAULT 'draft' NOT NULL,
	"current_version_id" uuid,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "programs_slug_unique" UNIQUE("slug"),
	CONSTRAINT "programs_slug_format" CHECK ("programs"."slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
	CONSTRAINT "programs_published_has_version" CHECK ("programs"."status" = 'draft' or "programs"."current_version_id" is not null)
);
--> statement-breakpoint
CREATE TABLE "safe_harbor_acceptances" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"program_id" uuid NOT NULL,
	"program_version_id" uuid NOT NULL,
	"content_sha256" char(64) NOT NULL,
	"locale" varchar(2) NOT NULL,
	"accepted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ip" varchar(64),
	"user_agent" varchar(512)
);
--> statement-breakpoint
ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "program_assets" ADD CONSTRAINT "program_assets_version_id_program_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."program_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "program_rewards" ADD CONSTRAINT "program_rewards_version_id_program_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."program_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "program_versions" ADD CONSTRAINT "program_versions_program_id_programs_id_fk" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "program_versions" ADD CONSTRAINT "program_versions_published_by_users_id_fk" FOREIGN KEY ("published_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "programs" ADD CONSTRAINT "programs_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "programs" ADD CONSTRAINT "programs_current_version_id_program_versions_id_fk" FOREIGN KEY ("current_version_id") REFERENCES "public"."program_versions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "programs" ADD CONSTRAINT "programs_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "safe_harbor_acceptances" ADD CONSTRAINT "safe_harbor_acceptances_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "safe_harbor_acceptances" ADD CONSTRAINT "safe_harbor_acceptances_program_id_programs_id_fk" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "safe_harbor_acceptances" ADD CONSTRAINT "safe_harbor_acceptances_program_version_id_program_versions_id_fk" FOREIGN KEY ("program_version_id") REFERENCES "public"."program_versions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "organization_members_user_idx" ON "organization_members" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "program_assets_position_idx" ON "program_assets" USING btree ("version_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "program_versions_program_no_idx" ON "program_versions" USING btree ("program_id","version_no");--> statement-breakpoint
CREATE UNIQUE INDEX "program_versions_one_draft_idx" ON "program_versions" USING btree ("program_id") WHERE "program_versions"."published_at" is null;--> statement-breakpoint
CREATE INDEX "programs_status_idx" ON "programs" USING btree ("status","visibility");--> statement-breakpoint
CREATE INDEX "programs_organization_idx" ON "programs" USING btree ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "safe_harbor_user_version_idx" ON "safe_harbor_acceptances" USING btree ("user_id","program_version_id");--> statement-breakpoint
CREATE INDEX "safe_harbor_program_idx" ON "safe_harbor_acceptances" USING btree ("program_id","user_id");--> statement-breakpoint
-- ADR 0005: published program versions and Safe Harbor acceptances never change.
-- Hand-written below this line (not generated by drizzle-kit). Same approach as audit_log (0001):
-- triggers hold for every database user; the API's user also loses UPDATE / DELETE / TRUNCATE on
-- the acceptances.
--
-- 1) A published version (published_at is set) can't be updated or deleted. A draft can be
--    edited, deleted, and published once (the update that sets published_at).
CREATE FUNCTION "program_versions_guard"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.published_at IS NOT NULL THEN
    RAISE EXCEPTION 'program version % is published and can''t be changed: % is not allowed', OLD.id, TG_OP
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  IF NEW.program_id <> OLD.program_id OR NEW.version_no <> OLD.version_no THEN
    RAISE EXCEPTION 'program_id and version_no of a version can''t change'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "program_versions_immutable"
  BEFORE UPDATE OR DELETE ON "program_versions"
  FOR EACH ROW EXECUTE FUNCTION "program_versions_guard"();
--> statement-breakpoint
-- 2) Assets and rewards belong to their version: no insert, update or delete once it's published.
CREATE FUNCTION "program_version_children_guard"() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  target uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN
    target := OLD.version_id;
  ELSE
    target := NEW.version_id;
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.version_id <> OLD.version_id THEN
    RAISE EXCEPTION '% rows can''t move to another version', TG_TABLE_NAME
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF EXISTS (SELECT 1 FROM program_versions WHERE id = target AND published_at IS NOT NULL) THEN
    RAISE EXCEPTION 'program version % is published: % on % is not allowed', target, TG_OP, TG_TABLE_NAME
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "program_assets_immutable"
  BEFORE INSERT OR UPDATE OR DELETE ON "program_assets"
  FOR EACH ROW EXECUTE FUNCTION "program_version_children_guard"();
--> statement-breakpoint
CREATE TRIGGER "program_rewards_immutable"
  BEFORE INSERT OR UPDATE OR DELETE ON "program_rewards"
  FOR EACH ROW EXECUTE FUNCTION "program_version_children_guard"();
--> statement-breakpoint
-- 3) A program's current version is one of its own published versions.
CREATE FUNCTION "programs_current_version_guard"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.current_version_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM program_versions
    WHERE id = NEW.current_version_id AND program_id = NEW.id AND published_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'current version of program % must be one of its published versions', NEW.id
      USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.slug <> OLD.slug THEN
    RAISE EXCEPTION 'the slug of a program can''t change'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "programs_current_version_check"
  BEFORE INSERT OR UPDATE ON "programs"
  FOR EACH ROW EXECUTE FUNCTION "programs_current_version_guard"();
--> statement-breakpoint
-- 4) FR-06 AC1: an acceptance names a published version of the same program and carries exactly
--    that version's hash. Once written it never changes.
CREATE FUNCTION "safe_harbor_acceptances_guard"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    RAISE EXCEPTION 'safe_harbor_acceptances is append-only: % is not allowed', TG_OP
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM program_versions
    WHERE id = NEW.program_version_id
      AND program_id = NEW.program_id
      AND published_at IS NOT NULL
      AND content_sha256 = NEW.content_sha256
  ) THEN
    RAISE EXCEPTION 'acceptance must name a published version of program % with its exact hash', NEW.program_id
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "safe_harbor_acceptances_append_only"
  BEFORE INSERT OR UPDATE OR DELETE ON "safe_harbor_acceptances"
  FOR EACH ROW EXECUTE FUNCTION "safe_harbor_acceptances_guard"();
--> statement-breakpoint
CREATE TRIGGER "safe_harbor_acceptances_no_truncate"
  BEFORE TRUNCATE ON "safe_harbor_acceptances"
  FOR EACH STATEMENT EXECUTE FUNCTION "safe_harbor_acceptances_guard"();
--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'cyberhunt_app') THEN
    REVOKE UPDATE, DELETE, TRUNCATE ON "safe_harbor_acceptances" FROM "cyberhunt_app";
  END IF;
END;
$$;
