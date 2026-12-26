CREATE TABLE sepherix.preview_grants (
  digest text PRIMARY KEY CHECK (digest ~ '^[0-9a-f]{64}$'),
  session_digest text NOT NULL REFERENCES sepherix.console_sessions(digest),
  user_id uuid NOT NULL,
  tenant_id uuid NOT NULL,
  project_id uuid NOT NULL,
  revision integer NOT NULL CHECK (revision > 0),
  model_version integer NOT NULL CHECK (model_version > 0),
  fixture_version integer NOT NULL CHECK (fixture_version > 0),
  issued_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL CHECK (expires_at > issued_at),
  FOREIGN KEY (tenant_id, project_id, revision)
    REFERENCES sepherix.forge_draft_revisions(tenant_id, project_id, revision)
);
--> statement-breakpoint
CREATE INDEX preview_session_issued ON sepherix.preview_grants(session_digest, issued_at);
CREATE INDEX preview_project_issued ON sepherix.preview_grants(project_id, issued_at);
CREATE INDEX preview_expiration ON sepherix.preview_grants(expires_at);
GRANT SELECT, INSERT ON sepherix.preview_grants TO sepherix_runtime;
--> statement-breakpoint
CREATE FUNCTION sepherix.read_preview_session(session_key text, idle_seconds integer)
RETURNS TABLE(user_id uuid, valid_until timestamptz)
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
  SELECT s.user_id, least(s.expires_at, s.last_seen_at + make_interval(secs => idle_seconds))
  FROM sepherix.console_sessions AS s
  JOIN sepherix.users AS u ON u.id = s.user_id
  WHERE s.digest = session_key AND s.revoked_at IS NULL AND u.status = 'active'
    AND least(s.expires_at, s.last_seen_at + make_interval(secs => idle_seconds)) > clock_timestamp();
$$;
REVOKE ALL ON FUNCTION sepherix.read_preview_session(text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION sepherix.read_preview_session(text, integer) TO sepherix_runtime;

--> statement-breakpoint
CREATE FUNCTION sepherix.cleanup_preview_grants() RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
  DELETE FROM sepherix.preview_grants WHERE digest IN (
    SELECT digest FROM sepherix.preview_grants
    WHERE expires_at <= clock_timestamp() - interval '1 minute'
    ORDER BY expires_at LIMIT 200 FOR UPDATE SKIP LOCKED
  );
$$;
REVOKE ALL ON FUNCTION sepherix.cleanup_preview_grants() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION sepherix.cleanup_preview_grants() TO sepherix_runtime;
