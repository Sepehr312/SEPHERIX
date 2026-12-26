REVOKE ALL ON sepherix.preview_grants FROM PUBLIC, sepherix_runtime;
--> statement-breakpoint
CREATE FUNCTION sepherix.issue_preview_grant(
  session_key text, idle_seconds integer, actor_id uuid, grant_key text,
  tenant_key uuid, project_key uuid, revision_number integer
)
RETURNS TABLE(session_valid boolean, scope_valid boolean, expires_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  session_deadline timestamptz;
  issued_time timestamptz;
  deadline timestamptz;
BEGIN
  -- Capacity checks must see commits from issuers that held these locks first.
  IF current_setting('transaction_isolation') <> 'read committed' THEN
    RAISE EXCEPTION 'Preview issuance requires read committed isolation' USING ERRCODE = '25000';
  END IF;
  PERFORM pg_advisory_xact_lock(260210, hashtext(session_key));
  PERFORM pg_advisory_xact_lock(260211, hashtext(project_key::text));

  -- Match login and account disable, which lock the user before the session.
  PERFORM FROM sepherix.users u
    WHERE u.id = actor_id AND u.status = 'active'
    FOR SHARE OF u;
  IF NOT FOUND THEN
    RETURN QUERY SELECT false, false, NULL::timestamptz;
    RETURN;
  END IF;

  SELECT least(s.expires_at, s.last_seen_at + make_interval(secs => idle_seconds))
    INTO session_deadline
    FROM sepherix.console_sessions s
    WHERE s.digest = session_key AND s.user_id = actor_id
      AND s.revoked_at IS NULL AND idle_seconds > 0
    FOR SHARE OF s;
  IF session_deadline IS NULL OR session_deadline <= clock_timestamp() THEN
    RETURN QUERY SELECT false, false, NULL::timestamptz;
    RETURN;
  END IF;

  -- Hold the authorization rows through commit, including the project scope.
  PERFORM FROM sepherix.tenants t
    JOIN sepherix.tenant_memberships m ON m.tenant_id = t.id
    JOIN sepherix.projects p ON p.tenant_id = t.id
    JOIN sepherix.forge_draft_revisions d ON d.tenant_id = t.id AND d.project_id = p.id
    WHERE t.id = tenant_key AND t.status = 'active'
      AND m.user_id = actor_id AND m.role = 'owner' AND m.status = 'active'
      AND p.id = project_key AND d.revision = revision_number
    FOR SHARE OF t, m, p;
  IF NOT FOUND THEN
    RETURN QUERY SELECT true, false, NULL::timestamptz;
    RETURN;
  END IF;

  issued_time := clock_timestamp();
  IF session_deadline <= issued_time THEN
    RETURN QUERY SELECT false, false, NULL::timestamptz;
    RETURN;
  END IF;

  INSERT INTO sepherix.preview_grants AS g
    (digest, session_digest, user_id, tenant_id, project_id, revision,
     model_version, fixture_version, issued_at, expires_at)
  SELECT grant_key, session_key, actor_id, tenant_key, project_key, revision_number,
         1, 1, issued_time, least(issued_time + interval '5 minutes', session_deadline)
  WHERE (SELECT count(*) FROM sepherix.preview_grants g
         WHERE g.session_digest = session_key AND g.issued_at > issued_time - interval '1 minute') < 10
    AND (SELECT count(*) FROM sepherix.preview_grants g
         WHERE g.project_id = project_key AND g.issued_at > issued_time - interval '1 minute') < 30
    AND (SELECT count(*) FROM sepherix.preview_grants g
         WHERE g.project_id = project_key AND g.expires_at > issued_time) < 20
    AND (SELECT count(*) FROM sepherix.preview_grants g
         WHERE g.project_id = project_key AND g.session_digest = session_key
           AND g.expires_at > issued_time) < 5
  RETURNING g.expires_at INTO deadline;

  RETURN QUERY SELECT true, true, deadline;
END
$$;
REVOKE ALL ON FUNCTION sepherix.issue_preview_grant(text, integer, uuid, text, uuid, uuid, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION sepherix.issue_preview_grant(text, integer, uuid, text, uuid, uuid, integer) TO sepherix_runtime;
--> statement-breakpoint
CREATE FUNCTION sepherix.read_preview_grant(grant_key text, session_key text, actor_id uuid, idle_seconds integer)
RETURNS TABLE(tenant_id uuid, project_id uuid, revision integer, model_version integer,
              fixture_version integer, expires_at timestamptz, expired boolean)
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
  SELECT g.tenant_id, g.project_id, g.revision, g.model_version, g.fixture_version,
         g.expires_at, g.expires_at <= clock_timestamp()
  FROM sepherix.preview_grants g
  JOIN sepherix.read_preview_session(session_key, idle_seconds) s ON s.user_id = g.user_id
  JOIN sepherix.tenant_memberships m ON m.tenant_id = g.tenant_id AND m.user_id = s.user_id
  JOIN sepherix.tenants t ON t.id = m.tenant_id
  WHERE g.digest = grant_key AND g.session_digest = session_key AND g.user_id = actor_id
    AND idle_seconds > 0 AND m.role = 'owner' AND m.status = 'active' AND t.status = 'active';
$$;
REVOKE ALL ON FUNCTION sepherix.read_preview_grant(text, text, uuid, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION sepherix.read_preview_grant(text, text, uuid, integer) TO sepherix_runtime;
