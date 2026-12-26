CREATE TYPE "sepherix"."project_type" AS ENUM('physical', 'digital', 'services');--> statement-breakpoint
CREATE TABLE "sepherix"."forge_draft_revisions" (
	"tenant_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"project_type" "sepherix"."project_type" NOT NULL,
	"revision" integer NOT NULL,
	"configuration" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "forge_draft_revisions_tenant_id_project_id_revision_pk" PRIMARY KEY("tenant_id","project_id","revision"),
	CONSTRAINT "forge_draft_revisions_typed_revision_unique" UNIQUE("tenant_id","project_id","project_type","revision"),
	CONSTRAINT "forge_draft_revision_positive" CHECK ("sepherix"."forge_draft_revisions"."revision" > 0),
	CONSTRAINT "forge_draft_configuration_contract" CHECK (
        (jsonb_typeof("sepherix"."forge_draft_revisions"."configuration") = 'object'
          AND "sepherix"."forge_draft_revisions"."configuration" ->> 'projectType' = "sepherix"."forge_draft_revisions"."project_type"::text
          AND jsonb_typeof("sepherix"."forge_draft_revisions"."configuration" -> 'configSchemaVersion') = 'number'
          AND jsonb_typeof("sepherix"."forge_draft_revisions"."configuration" -> 'settingsSchemaVersions') = 'object'
          AND jsonb_typeof("sepherix"."forge_draft_revisions"."configuration" -> 'settings') = 'object') IS TRUE)
);
--> statement-breakpoint
ALTER TABLE "sepherix"."forge_draft_revisions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "sepherix"."projects" ADD COLUMN "project_type" "sepherix"."project_type";--> statement-breakpoint
ALTER TABLE "sepherix"."projects" ADD COLUMN "draft_revision" integer;--> statement-breakpoint
ALTER TABLE "sepherix"."projects" ADD CONSTRAINT "projects_tenant_id_id_type_unique" UNIQUE("tenant_id","id","project_type");--> statement-breakpoint
ALTER TABLE "sepherix"."forge_draft_revisions" ADD CONSTRAINT "forge_draft_revisions_project_type_fk" FOREIGN KEY ("tenant_id","project_id","project_type") REFERENCES "sepherix"."projects"("tenant_id","id","project_type") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sepherix"."projects" ADD CONSTRAINT "projects_forge_draft_head_fk" FOREIGN KEY ("tenant_id","id","project_type","draft_revision") REFERENCES "sepherix"."forge_draft_revisions"("tenant_id","project_id","project_type","revision") ON DELETE no action ON UPDATE no action DEFERRABLE INITIALLY DEFERRED;--> statement-breakpoint
ALTER TABLE "sepherix"."projects" ADD CONSTRAINT "projects_draft_type_pair" CHECK (("sepherix"."projects"."project_type" IS NULL AND "sepherix"."projects"."draft_revision" IS NULL)
          OR ("sepherix"."projects"."project_type" IS NOT NULL AND "sepherix"."projects"."draft_revision" IS NOT NULL AND "sepherix"."projects"."draft_revision" > 0));
--> statement-breakpoint
ALTER TABLE sepherix.forge_draft_revisions FORCE ROW LEVEL SECURITY;
CREATE POLICY forge_draft_migration ON sepherix.forge_draft_revisions
  FOR ALL TO sepherix_migrator USING (true) WITH CHECK (true);
CREATE POLICY forge_draft_owner_read ON sepherix.forge_draft_revisions
  FOR SELECT TO sepherix_runtime USING (
    tenant_id = nullif(current_setting('sepherix.tenant_id', true), '')::uuid
    AND project_id = nullif(current_setting('sepherix.project_id', true), '')::uuid
    AND EXISTS (
      SELECT FROM sepherix.tenants t
      JOIN sepherix.tenant_memberships m ON m.tenant_id = t.id
      JOIN sepherix.users u ON u.id = m.user_id
      WHERE t.id = forge_draft_revisions.tenant_id
        AND t.status = 'active' AND m.role = 'owner' AND m.status = 'active'
        AND u.id = nullif(current_setting('sepherix.user_id', true), '')::uuid
        AND u.status = 'active'
    )
  );
GRANT SELECT ON sepherix.forge_draft_revisions TO sepherix_runtime;
REVOKE SELECT ON sepherix.projects FROM sepherix_runtime;
GRANT SELECT (tenant_id, id, name, status, created_at) ON sepherix.projects TO sepherix_runtime;
--> statement-breakpoint
CREATE FUNCTION sepherix.read_forge_draft_head()
RETURNS TABLE (project_type sepherix.project_type, draft_revision integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
  SELECT p.project_type, p.draft_revision
  FROM sepherix.projects p
  JOIN sepherix.tenants t ON t.id = p.tenant_id
  JOIN sepherix.tenant_memberships m ON m.tenant_id = t.id
  JOIN sepherix.users u ON u.id = m.user_id
  WHERE p.id = nullif(current_setting('sepherix.project_id', true), '')::uuid
    AND p.tenant_id = nullif(current_setting('sepherix.tenant_id', true), '')::uuid
    AND u.id = nullif(current_setting('sepherix.user_id', true), '')::uuid
    AND u.status = 'active' AND t.status = 'active'
    AND m.role = 'owner' AND m.status = 'active'
$$;
REVOKE ALL ON FUNCTION sepherix.read_forge_draft_head() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION sepherix.read_forge_draft_head() TO sepherix_runtime;
--> statement-breakpoint
CREATE FUNCTION sepherix.guard_forge_project_draft()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF OLD.project_type IS NOT NULL AND NEW.project_type IS DISTINCT FROM OLD.project_type THEN
    RAISE EXCEPTION 'Project type is immutable' USING ERRCODE = 'SF002';
  END IF;
  IF NEW.draft_revision IS DISTINCT FROM OLD.draft_revision
    AND NEW.draft_revision IS DISTINCT FROM coalesce(OLD.draft_revision, 0) + 1 THEN
    RAISE EXCEPTION 'Draft revision must advance by one' USING ERRCODE = 'SF001';
  END IF;
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION sepherix.guard_forge_project_draft() FROM PUBLIC;
CREATE TRIGGER guard_forge_project_draft
  BEFORE UPDATE OF project_type, draft_revision ON sepherix.projects
  FOR EACH ROW EXECUTE FUNCTION sepherix.guard_forge_project_draft();
--> statement-breakpoint
CREATE FUNCTION sepherix.reject_forge_snapshot_change()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'Forge snapshots are immutable' USING ERRCODE = '55000';
END
$$;
REVOKE ALL ON FUNCTION sepherix.reject_forge_snapshot_change() FROM PUBLIC;
CREATE TRIGGER reject_forge_snapshot_change
  BEFORE UPDATE OR DELETE ON sepherix.forge_draft_revisions
  FOR EACH ROW EXECUTE FUNCTION sepherix.reject_forge_snapshot_change();
--> statement-breakpoint
CREATE FUNCTION sepherix.append_forge_draft(
  expected_revision integer, selected_type sepherix.project_type, resolved_configuration jsonb
) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  actor uuid := nullif(current_setting('sepherix.user_id', true), '')::uuid;
  scoped_tenant uuid := nullif(current_setting('sepherix.tenant_id', true), '')::uuid;
  scoped_project uuid := nullif(current_setting('sepherix.project_id', true), '')::uuid;
  current_type sepherix.project_type;
  current_revision integer;
BEGIN
  -- Hold the authorization rows until commit so concurrent revocation cannot
  -- take effect between the authorization decision and the write.
  PERFORM FROM sepherix.tenants t
    JOIN sepherix.tenant_memberships m ON m.tenant_id = t.id
    JOIN sepherix.users u ON u.id = m.user_id
    WHERE t.id = scoped_tenant AND t.status = 'active'
      AND m.role = 'owner' AND m.status = 'active'
      AND u.id = actor AND u.status = 'active'
    FOR SHARE OF t, m, u;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Project unavailable' USING ERRCODE = 'SF003';
  END IF;

  SELECT project_type, coalesce(draft_revision, 0)
    INTO current_type, current_revision
    FROM sepherix.projects
    WHERE tenant_id = scoped_tenant AND id = scoped_project
    FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Project unavailable' USING ERRCODE = 'SF003';
  END IF;

  IF selected_type IS NULL OR expected_revision IS NULL OR expected_revision < 0 THEN
    RAISE EXCEPTION 'Invalid draft arguments' USING ERRCODE = '22023';
  END IF;
  IF current_revision <> expected_revision THEN
    RAISE EXCEPTION 'Draft revision conflict' USING ERRCODE = 'SF001';
  END IF;
  IF current_type IS NOT NULL AND current_type <> selected_type THEN
    RAISE EXCEPTION 'Project type is immutable' USING ERRCODE = 'SF002';
  END IF;

  UPDATE sepherix.projects
    SET project_type = selected_type, draft_revision = current_revision + 1
    WHERE tenant_id = scoped_tenant AND id = scoped_project;
  INSERT INTO sepherix.forge_draft_revisions
    (tenant_id, project_id, project_type, revision, configuration)
    VALUES (scoped_tenant, scoped_project, selected_type, current_revision + 1, resolved_configuration);
  RETURN current_revision + 1;
END
$$;
REVOKE ALL ON FUNCTION sepherix.append_forge_draft(integer, sepherix.project_type, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION sepherix.append_forge_draft(integer, sepherix.project_type, jsonb) TO sepherix_runtime;
