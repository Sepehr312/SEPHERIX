CREATE FUNCTION sepherix.first_owned_project()
RETURNS TABLE (tenant_id uuid, project_id uuid, name text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
  SELECT b.tenant_id, b.project_id, p.name
  FROM sepherix.tenant_bootstraps AS b
  JOIN sepherix.users AS u ON u.id = b.user_id
  JOIN sepherix.tenant_memberships AS m
    ON m.tenant_id = b.tenant_id AND m.user_id = b.user_id
  JOIN sepherix.tenants AS t ON t.id = b.tenant_id
  JOIN sepherix.projects AS p ON p.tenant_id = b.tenant_id AND p.id = b.project_id
  WHERE b.user_id = nullif(current_setting('sepherix.user_id', true), '')::uuid
    AND u.status = 'active' AND m.role = 'owner' AND m.status = 'active'
    AND t.status = 'active'
$$;
REVOKE ALL ON FUNCTION sepherix.first_owned_project() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION sepherix.first_owned_project() TO sepherix_runtime;
