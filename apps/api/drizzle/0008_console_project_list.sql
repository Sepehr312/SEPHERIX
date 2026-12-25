CREATE FUNCTION sepherix.console_project_list()
RETURNS TABLE (tenant_id uuid, project_id uuid, name text, status sepherix.project_status)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
  SELECT p.tenant_id, p.id, p.name,
    CASE WHEN m.role = 'owner' THEN p.status END
  FROM sepherix.users AS u
  JOIN sepherix.tenant_memberships AS m ON m.user_id = u.id AND m.status = 'active'
  JOIN sepherix.tenants AS t ON t.id = m.tenant_id AND t.status = 'active'
  JOIN sepherix.projects AS p ON p.tenant_id = t.id
  WHERE u.id = nullif(current_setting('sepherix.user_id', true), '')::uuid
    AND u.status = 'active'
    AND (
      m.role = 'owner'
      OR (
        m.role = 'staff' AND EXISTS (
          SELECT FROM sepherix.project_staff_assignments AS a
          WHERE a.user_id = u.id AND a.tenant_id = p.tenant_id AND a.project_id = p.id
        )
      )
    )
  ORDER BY p.created_at DESC, p.id DESC
$$;
REVOKE ALL ON FUNCTION sepherix.console_project_list() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION sepherix.console_project_list() TO sepherix_runtime;

CREATE FUNCTION sepherix.audit_tenant_bootstrap()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  INSERT INTO sepherix.rbac_audit_events
    (actor_id, target_user_id, tenant_id, project_id, action, correlation_id)
  VALUES
    (NEW.user_id, NEW.user_id, NEW.tenant_id, NEW.project_id, 'tenant_created', NEW.request_id);
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION sepherix.audit_tenant_bootstrap() FROM PUBLIC;
CREATE TRIGGER audit_tenant_bootstrap
  AFTER INSERT ON sepherix.tenant_bootstraps
  FOR EACH ROW EXECUTE FUNCTION sepherix.audit_tenant_bootstrap();
