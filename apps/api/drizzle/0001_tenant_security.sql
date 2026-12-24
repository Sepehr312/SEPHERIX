ALTER TABLE sepherix.users FORCE ROW LEVEL SECURITY;
ALTER TABLE sepherix.tenants FORCE ROW LEVEL SECURITY;
ALTER TABLE sepherix.tenant_memberships FORCE ROW LEVEL SECURITY;
ALTER TABLE sepherix.projects FORCE ROW LEVEL SECURITY;

CREATE POLICY user_migration ON sepherix.users TO sepherix_migrator USING (true);
CREATE POLICY tenant_migration ON sepherix.tenants TO sepherix_migrator USING (true);
CREATE POLICY membership_migration ON sepherix.tenant_memberships TO sepherix_migrator USING (true);
CREATE POLICY project_migration ON sepherix.projects TO sepherix_migrator USING (true);

CREATE POLICY user_self ON sepherix.users FOR SELECT TO sepherix_runtime
  USING (id = nullif(current_setting('sepherix.user_id', true), '')::uuid);

CREATE POLICY membership_self ON sepherix.tenant_memberships FOR SELECT TO sepherix_runtime
  USING (user_id IN (SELECT id FROM sepherix.users WHERE status = 'active'));

CREATE POLICY tenant_scope ON sepherix.tenants FOR SELECT TO sepherix_runtime
  USING (
    id = nullif(current_setting('sepherix.tenant_id', true), '')::uuid
    AND status = 'active'
    AND EXISTS (
      SELECT FROM sepherix.tenant_memberships AS m
      WHERE m.tenant_id = tenants.id AND m.role = 'owner' AND m.status = 'active'
    )
  );

CREATE POLICY project_scope ON sepherix.projects FOR SELECT TO sepherix_runtime
  USING (
    id = nullif(current_setting('sepherix.project_id', true), '')::uuid
    AND tenant_id IN (SELECT id FROM sepherix.tenants)
  );

GRANT SELECT (id, status) ON sepherix.users TO sepherix_runtime;
GRANT SELECT ON sepherix.tenants, sepherix.projects, sepherix.tenant_memberships TO sepherix_runtime;

CREATE FUNCTION sepherix.bootstrap_tenant(
  request_id uuid, tenant_name text, project_name text
) RETURNS TABLE (tenant_id uuid, project_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  actor uuid := nullif(current_setting('sepherix.user_id', true), '')::uuid;
  existing sepherix.tenant_bootstraps%ROWTYPE;
  new_tenant uuid;
  new_project uuid;
BEGIN
  PERFORM FROM sepherix.users WHERE id = actor AND status = 'active' FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active Console account required' USING ERRCODE = '42501';
  END IF;

  IF request_id IS NULL OR tenant_name IS NULL OR project_name IS NULL THEN
    RAISE EXCEPTION 'Incomplete tenant bootstrap request' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO existing FROM sepherix.tenant_bootstraps WHERE user_id = actor;
  IF FOUND THEN
    IF existing.request_id <> request_id
       OR existing.tenant_name <> tenant_name
       OR existing.project_name <> project_name THEN
      RAISE EXCEPTION 'Tenant bootstrap request conflicts with prior request' USING ERRCODE = '22023';
    END IF;
    PERFORM FROM sepherix.tenant_memberships AS m
      JOIN sepherix.tenants AS t ON t.id = m.tenant_id
      WHERE m.user_id = actor AND m.tenant_id = existing.tenant_id
        AND m.role = 'owner' AND m.status = 'active' AND t.status = 'active';
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Active tenant ownership required' USING ERRCODE = '42501';
    END IF;
    RETURN QUERY SELECT existing.tenant_id, existing.project_id;
    RETURN;
  END IF;

  IF EXISTS (SELECT FROM sepherix.tenant_memberships WHERE user_id = actor) THEN
    RAISE EXCEPTION 'Account already has a tenant membership' USING ERRCODE = '42501';
  END IF;

  INSERT INTO sepherix.tenants (name) VALUES (tenant_name)
    RETURNING id INTO new_tenant;
  INSERT INTO sepherix.tenant_memberships (tenant_id, user_id, role)
    VALUES (new_tenant, actor, 'owner');
  INSERT INTO sepherix.projects (tenant_id, name) VALUES (new_tenant, project_name)
    RETURNING id INTO new_project;
  INSERT INTO sepherix.tenant_bootstraps
    VALUES (actor, request_id, tenant_name, project_name, new_tenant, new_project);
  RETURN QUERY SELECT new_tenant, new_project;
END
$$;
REVOKE ALL ON FUNCTION sepherix.bootstrap_tenant(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION sepherix.bootstrap_tenant(uuid, text, text) TO sepherix_runtime;
