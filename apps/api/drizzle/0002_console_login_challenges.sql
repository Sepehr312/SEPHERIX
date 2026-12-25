CREATE TABLE "sepherix"."console_login_challenges" (
	"state_digest" text PRIMARY KEY NOT NULL,
	"browser_digest" text NOT NULL,
	"verifier" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE INDEX "console_login_challenges_expires_at_index" ON "sepherix"."console_login_challenges" USING btree ("expires_at");
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON sepherix.console_login_challenges TO sepherix_runtime;
--> statement-breakpoint
CREATE FUNCTION sepherix.issue_console_session(
  identity_issuer text, identity_subject text, session_digest text,
  previous_digest text, lifetime_seconds integer
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  account_id uuid;
  issued_at timestamptz;
BEGIN
  IF identity_issuer IS DISTINCT FROM 'https://oauth.telegram.org'
     OR identity_subject IS NULL OR length(identity_subject) NOT BETWEEN 1 AND 255
     OR lifetime_seconds IS NULL OR lifetime_seconds < 1 THEN
    RAISE EXCEPTION 'Invalid Console identity or lifetime' USING ERRCODE = '22023';
  END IF;

  -- Serialize first login for this issuer and subject, including absent identities.
  PERFORM pg_advisory_xact_lock(hashtextextended(identity_subject, 741001));
  SELECT user_id INTO account_id FROM sepherix.external_identities
    WHERE issuer = identity_issuer AND subject = identity_subject;
  IF NOT FOUND THEN
    INSERT INTO sepherix.users DEFAULT VALUES RETURNING id INTO account_id;
    INSERT INTO sepherix.external_identities (issuer, subject, user_id)
      VALUES (identity_issuer, identity_subject, account_id);
  END IF;

  PERFORM FROM sepherix.users WHERE id = account_id AND status = 'active' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  issued_at := clock_timestamp();
  INSERT INTO sepherix.console_sessions (digest, user_id, created_at, last_seen_at, expires_at)
    VALUES (session_digest, account_id, issued_at, issued_at,
      issued_at + make_interval(secs => lifetime_seconds));
  UPDATE sepherix.console_sessions SET revoked_at = clock_timestamp()
    WHERE digest = previous_digest AND revoked_at IS NULL;
  RETURN account_id;
END
$$;
--> statement-breakpoint
CREATE FUNCTION sepherix.touch_console_session(session_digest text, idle_seconds integer)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  session_row sepherix.console_sessions%ROWTYPE;
  checked_at timestamptz;
BEGIN
  SELECT * INTO session_row FROM sepherix.console_sessions
    WHERE digest = session_digest FOR UPDATE;
  checked_at := clock_timestamp();
  IF NOT FOUND OR session_row.revoked_at IS NOT NULL OR session_row.expires_at <= checked_at
     OR idle_seconds IS NULL OR idle_seconds < 1
     OR session_row.last_seen_at + make_interval(secs => idle_seconds) <= checked_at
     OR NOT EXISTS (
       SELECT FROM sepherix.users WHERE id = session_row.user_id AND status = 'active'
     ) THEN
    RETURN NULL;
  END IF;

  UPDATE sepherix.console_sessions SET last_seen_at = greatest(last_seen_at, checked_at)
    WHERE digest = session_digest;
  RETURN session_row.user_id;
END
$$;
--> statement-breakpoint
CREATE FUNCTION sepherix.revoke_console_session(session_digest text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
  UPDATE sepherix.console_sessions SET revoked_at = clock_timestamp()
    WHERE digest = session_digest AND revoked_at IS NULL;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION sepherix.issue_console_session(text, text, text, text, integer),
  sepherix.touch_console_session(text, integer), sepherix.revoke_console_session(text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION sepherix.issue_console_session(text, text, text, text, integer),
  sepherix.touch_console_session(text, integer), sepherix.revoke_console_session(text)
  TO sepherix_runtime;

--> statement-breakpoint
CREATE FUNCTION sepherix.revoke_sessions_on_disable() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  UPDATE sepherix.console_sessions SET revoked_at = clock_timestamp()
    WHERE user_id = NEW.id AND revoked_at IS NULL;
  RETURN NEW;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION sepherix.revoke_sessions_on_disable() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER revoke_console_sessions_on_disable
  AFTER UPDATE OF status ON sepherix.users
  FOR EACH ROW
  WHEN (OLD.status IS DISTINCT FROM NEW.status AND NEW.status = 'disabled')
  EXECUTE FUNCTION sepherix.revoke_sessions_on_disable();
