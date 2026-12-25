CREATE TABLE "sepherix"."platform_role_grants" (
	"user_id" uuid NOT NULL,
	"role" text NOT NULL,
	"status" "sepherix"."account_status" DEFAULT 'active' NOT NULL,
	"reference" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "platform_role_grants_user_id_role_pk" PRIMARY KEY("user_id","role"),
	CONSTRAINT "platform_role_known" CHECK ("sepherix"."platform_role_grants"."role" = 'platform_admin')
);
--> statement-breakpoint
ALTER TABLE "sepherix"."platform_role_grants" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "sepherix"."project_staff_assignments" (
	"tenant_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "project_staff_assignments_tenant_id_project_id_user_id_pk" PRIMARY KEY("tenant_id","project_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "sepherix"."project_staff_assignments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "sepherix"."rbac_audit_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_id" uuid NOT NULL,
	"target_user_id" uuid NOT NULL,
	"tenant_id" uuid,
	"project_id" uuid,
	"action" text NOT NULL,
	"correlation_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sepherix"."rbac_audit_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "sepherix"."platform_role_grants" ADD CONSTRAINT "platform_role_grants_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "sepherix"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sepherix"."project_staff_assignments" ADD CONSTRAINT "project_staff_assignments_tenant_id_project_id_projects_tenant_id_id_fk" FOREIGN KEY ("tenant_id","project_id") REFERENCES "sepherix"."projects"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sepherix"."project_staff_assignments" ADD CONSTRAINT "project_staff_assignments_tenant_id_user_id_tenant_memberships_tenant_id_user_id_fk" FOREIGN KEY ("tenant_id","user_id") REFERENCES "sepherix"."tenant_memberships"("tenant_id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "project_staff_assignments_tenant_id_user_id_index" ON "sepherix"."project_staff_assignments" USING btree ("tenant_id","user_id");--> statement-breakpoint
CREATE INDEX "rbac_audit_events_tenant_id_created_at_index" ON "sepherix"."rbac_audit_events" USING btree ("tenant_id","created_at");
--> statement-breakpoint
ALTER TABLE sepherix.project_staff_assignments FORCE ROW LEVEL SECURITY;
ALTER TABLE sepherix.platform_role_grants FORCE ROW LEVEL SECURITY;
ALTER TABLE sepherix.rbac_audit_events FORCE ROW LEVEL SECURITY;

CREATE POLICY assignment_migration ON sepherix.project_staff_assignments
  TO sepherix_migrator USING (true);
CREATE POLICY platform_grant_migration ON sepherix.platform_role_grants
  TO sepherix_migrator USING (true);
CREATE POLICY audit_insert ON sepherix.rbac_audit_events
  FOR INSERT TO sepherix_migrator WITH CHECK (true);
CREATE POLICY audit_read ON sepherix.rbac_audit_events
  FOR SELECT TO sepherix_migrator USING (true);

CREATE FUNCTION sepherix.staff_has_project(target_tenant uuid, target_project uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
  SELECT EXISTS (
    SELECT FROM sepherix.project_staff_assignments AS a
    JOIN sepherix.tenant_memberships AS m USING (tenant_id, user_id)
    JOIN sepherix.tenants AS t ON t.id = a.tenant_id
    JOIN sepherix.users AS u ON u.id = a.user_id
    WHERE a.tenant_id = target_tenant AND a.project_id = target_project
      AND a.user_id = nullif(current_setting('sepherix.user_id', true), '')::uuid
      AND t.status = 'active' AND u.status = 'active'
      AND m.role = 'staff' AND m.status = 'active'
      AND a.tenant_id = nullif(current_setting('sepherix.tenant_id', true), '')::uuid
      AND a.project_id = nullif(current_setting('sepherix.project_id', true), '')::uuid
  )
$$;
REVOKE ALL ON FUNCTION sepherix.staff_has_project(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION sepherix.staff_has_project(uuid, uuid) TO sepherix_runtime;

ALTER POLICY project_scope ON sepherix.projects USING (
  id = nullif(current_setting('sepherix.project_id', true), '')::uuid
  AND tenant_id = nullif(current_setting('sepherix.tenant_id', true), '')::uuid
  AND (
    tenant_id IN (SELECT id FROM sepherix.tenants)
    OR sepherix.staff_has_project(tenant_id, id)
  )
);

CREATE FUNCTION sepherix.has_platform_admin_grant()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
  SELECT EXISTS (
    SELECT FROM sepherix.platform_role_grants AS g
    JOIN sepherix.users AS u ON u.id = g.user_id
    WHERE g.user_id = nullif(current_setting('sepherix.platform_user_id', true), '')::uuid
      AND g.role = 'platform_admin' AND g.status = 'active' AND u.status = 'active'
  )
$$;
REVOKE ALL ON FUNCTION sepherix.has_platform_admin_grant() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION sepherix.has_platform_admin_grant() TO sepherix_platform;

CREATE FUNCTION sepherix.check_staff_assignment()
RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'Replace a staff assignment using revoke and assign' USING ERRCODE = '42501';
  END IF;
  PERFORM FROM sepherix.users WHERE id = NEW.user_id AND status = 'active' FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active staff account required' USING ERRCODE = '42501';
  END IF;
  PERFORM FROM sepherix.tenant_memberships AS m
    WHERE m.tenant_id = NEW.tenant_id AND m.user_id = NEW.user_id
      AND m.role = 'staff' AND m.status = 'active'
    FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active staff membership required' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION sepherix.check_staff_assignment() FROM PUBLIC;
CREATE TRIGGER check_staff_assignment BEFORE INSERT OR UPDATE
  ON sepherix.project_staff_assignments
  FOR EACH ROW EXECUTE FUNCTION sepherix.check_staff_assignment();

CREATE FUNCTION sepherix.revoke_inactive_staff_assignments()
RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  DELETE FROM sepherix.project_staff_assignments
    WHERE tenant_id = OLD.tenant_id AND user_id = OLD.user_id;
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION sepherix.revoke_inactive_staff_assignments() FROM PUBLIC;
CREATE TRIGGER revoke_inactive_staff_assignments
  AFTER UPDATE OF role, status ON sepherix.tenant_memberships
  FOR EACH ROW
  WHEN (OLD.role = 'staff' AND OLD.status = 'active'
        AND (NEW.role <> 'staff' OR NEW.status <> 'active'))
  EXECUTE FUNCTION sepherix.revoke_inactive_staff_assignments();

CREATE FUNCTION sepherix.record_rbac_change()
RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  actor uuid := nullif(current_setting('sepherix.audit_actor_id', true), '')::uuid;
  correlation uuid := nullif(current_setting('sepherix.audit_correlation_id', true), '')::uuid;
BEGIN
  IF TG_TABLE_NAME = 'project_staff_assignments' THEN
    IF TG_OP = 'INSERT' THEN
      INSERT INTO sepherix.rbac_audit_events
        (actor_id, target_user_id, tenant_id, project_id, action, correlation_id)
        VALUES (actor, NEW.user_id, NEW.tenant_id, NEW.project_id, 'staff_assigned', correlation);
    ELSE
      INSERT INTO sepherix.rbac_audit_events
        (actor_id, target_user_id, tenant_id, project_id, action, correlation_id)
        VALUES (actor, OLD.user_id, OLD.tenant_id, OLD.project_id, 'staff_revoked', correlation);
    END IF;
  ELSE
    IF TG_OP = 'UPDATE' AND (OLD.user_id, OLD.role, OLD.reference, OLD.created_at)
                           IS DISTINCT FROM (NEW.user_id, NEW.role, NEW.reference, NEW.created_at) THEN
      RAISE EXCEPTION 'Platform grant identity is immutable' USING ERRCODE = '42501';
    END IF;
    IF TG_OP = 'UPDATE' AND OLD.status = NEW.status THEN
      RETURN NULL;
    END IF;
    INSERT INTO sepherix.rbac_audit_events
      (actor_id, target_user_id, action, correlation_id)
      VALUES (actor, COALESCE(NEW.user_id, OLD.user_id),
        CASE WHEN TG_OP = 'DELETE' OR NEW.status = 'disabled' THEN 'platform_revoked'
             ELSE 'platform_granted' END, correlation);
  END IF;
  RETURN NULL;
END
$$;
REVOKE ALL ON FUNCTION sepherix.record_rbac_change() FROM PUBLIC;
CREATE TRIGGER audit_staff_assignment AFTER INSERT OR DELETE
  ON sepherix.project_staff_assignments
  FOR EACH ROW EXECUTE FUNCTION sepherix.record_rbac_change();
CREATE TRIGGER audit_platform_grant AFTER INSERT OR UPDATE OR DELETE
  ON sepherix.platform_role_grants
  FOR EACH ROW EXECUTE FUNCTION sepherix.record_rbac_change();

CREATE FUNCTION sepherix.change_staff_assignment(
  target_tenant uuid, target_project uuid, target_staff uuid,
  assign boolean, correlation uuid
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  actor uuid := nullif(current_setting('sepherix.user_id', true), '')::uuid;
  prior_actor text := coalesce(current_setting('sepherix.audit_actor_id', true), '');
  prior_correlation text := coalesce(current_setting('sepherix.audit_correlation_id', true), '');
  locked_accounts integer;
BEGIN
  IF assign IS NULL OR correlation IS NULL OR target_staff IS NULL OR target_staff = actor THEN
    RETURN false;
  END IF;
  PERFORM FROM sepherix.users WHERE id IN (actor, target_staff) AND status = 'active'
    ORDER BY id FOR SHARE;
  GET DIAGNOSTICS locked_accounts = ROW_COUNT;
  IF locked_accounts <> 2 THEN RETURN false; END IF;
  PERFORM FROM sepherix.tenants WHERE id = target_tenant AND status = 'active' FOR SHARE;
  IF NOT FOUND THEN RETURN false; END IF;
  PERFORM FROM sepherix.tenant_memberships
    WHERE tenant_id = target_tenant AND user_id = actor AND role = 'owner' AND status = 'active'
    FOR SHARE;
  IF NOT FOUND THEN RETURN false; END IF;
  PERFORM FROM sepherix.tenant_memberships
    WHERE tenant_id = target_tenant AND user_id = target_staff AND role = 'staff' AND status = 'active'
    FOR SHARE;
  IF NOT FOUND THEN RETURN false; END IF;
  PERFORM FROM sepherix.projects WHERE tenant_id = target_tenant AND id = target_project FOR SHARE;
  IF NOT FOUND THEN RETURN false; END IF;

  PERFORM set_config('sepherix.audit_actor_id', actor::text, true),
          set_config('sepherix.audit_correlation_id', correlation::text, true);
  IF assign THEN
    INSERT INTO sepherix.project_staff_assignments (tenant_id, project_id, user_id)
      VALUES (target_tenant, target_project, target_staff) ON CONFLICT DO NOTHING;
  ELSE
    DELETE FROM sepherix.project_staff_assignments
      WHERE tenant_id = target_tenant AND project_id = target_project AND user_id = target_staff;
  END IF;
  PERFORM set_config('sepherix.audit_actor_id', prior_actor, true),
          set_config('sepherix.audit_correlation_id', prior_correlation, true);
  RETURN true;
END
$$;
REVOKE ALL ON FUNCTION sepherix.change_staff_assignment(uuid, uuid, uuid, boolean, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION sepherix.change_staff_assignment(uuid, uuid, uuid, boolean, uuid) TO sepherix_runtime;
