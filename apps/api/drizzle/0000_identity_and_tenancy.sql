DO $$
BEGIN
  IF current_user <> 'sepherix_migrator' THEN
    RAISE EXCEPTION 'SEPHERIX migrations require sepherix_migrator';
  END IF;
END $$;
--> statement-breakpoint
CREATE TYPE "sepherix"."account_status" AS ENUM('active', 'disabled');--> statement-breakpoint
CREATE TYPE "sepherix"."membership_role" AS ENUM('owner', 'staff');--> statement-breakpoint
CREATE TYPE "sepherix"."project_status" AS ENUM('draft');--> statement-breakpoint
CREATE TABLE "sepherix"."console_sessions" (
	"digest" text PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "console_session_digest" CHECK ("sepherix"."console_sessions"."digest" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "console_session_times" CHECK ("sepherix"."console_sessions"."last_seen_at" >= "sepherix"."console_sessions"."created_at"
    AND "sepherix"."console_sessions"."expires_at" > "sepherix"."console_sessions"."last_seen_at"
    AND ("sepherix"."console_sessions"."revoked_at" IS NULL OR "sepherix"."console_sessions"."revoked_at" >= "sepherix"."console_sessions"."created_at"))
);
--> statement-breakpoint
CREATE TABLE "sepherix"."external_identities" (
	"issuer" text NOT NULL,
	"subject" text NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "external_identities_issuer_subject_pk" PRIMARY KEY("issuer","subject"),
	CONSTRAINT "identity_nonempty" CHECK (length(btrim("sepherix"."external_identities"."issuer")) > 0 AND length("sepherix"."external_identities"."subject") > 0)
);
--> statement-breakpoint
CREATE TABLE "sepherix"."tenant_memberships" (
	"tenant_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" "sepherix"."membership_role" NOT NULL,
	"status" "sepherix"."account_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tenant_memberships_tenant_id_user_id_pk" PRIMARY KEY("tenant_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "sepherix"."tenant_memberships" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "sepherix"."projects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"status" "sepherix"."project_status" DEFAULT 'draft' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "projects_tenant_id_id_unique" UNIQUE("tenant_id","id"),
	CONSTRAINT "project_name_length" CHECK (char_length(btrim("sepherix"."projects"."name")) BETWEEN 1 AND 120)
);
--> statement-breakpoint
ALTER TABLE "sepherix"."projects" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "sepherix"."tenant_bootstraps" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"request_id" uuid NOT NULL,
	"tenant_name" text NOT NULL,
	"project_name" text NOT NULL,
	"tenant_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sepherix"."tenants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"status" "sepherix"."account_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tenant_name_length" CHECK (char_length(btrim("sepherix"."tenants"."name")) BETWEEN 1 AND 120)
);
--> statement-breakpoint
ALTER TABLE "sepherix"."tenants" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "sepherix"."users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"status" "sepherix"."account_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sepherix"."users" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "sepherix"."console_sessions" ADD CONSTRAINT "console_sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "sepherix"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sepherix"."external_identities" ADD CONSTRAINT "external_identities_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "sepherix"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sepherix"."tenant_memberships" ADD CONSTRAINT "tenant_memberships_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "sepherix"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sepherix"."tenant_memberships" ADD CONSTRAINT "tenant_memberships_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "sepherix"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sepherix"."projects" ADD CONSTRAINT "projects_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "sepherix"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sepherix"."tenant_bootstraps" ADD CONSTRAINT "tenant_bootstraps_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "sepherix"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sepherix"."tenant_bootstraps" ADD CONSTRAINT "tenant_bootstraps_tenant_id_user_id_tenant_memberships_tenant_id_user_id_fk" FOREIGN KEY ("tenant_id","user_id") REFERENCES "sepherix"."tenant_memberships"("tenant_id","user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sepherix"."tenant_bootstraps" ADD CONSTRAINT "tenant_bootstraps_tenant_id_project_id_projects_tenant_id_id_fk" FOREIGN KEY ("tenant_id","project_id") REFERENCES "sepherix"."projects"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "console_sessions_user_id_index" ON "sepherix"."console_sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "console_sessions_expires_at_index" ON "sepherix"."console_sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "external_identities_user_id_index" ON "sepherix"."external_identities" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "tenant_memberships_user_id_index" ON "sepherix"."tenant_memberships" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "one_active_owner" ON "sepherix"."tenant_memberships" USING btree ("tenant_id") WHERE "sepherix"."tenant_memberships"."role" = 'owner' AND "sepherix"."tenant_memberships"."status" = 'active';--> statement-breakpoint
CREATE INDEX "tenant_bootstraps_tenant_id_project_id_index" ON "sepherix"."tenant_bootstraps" USING btree ("tenant_id","project_id");