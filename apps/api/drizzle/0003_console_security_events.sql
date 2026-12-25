CREATE TYPE "sepherix"."console_security_event" AS ENUM('session_issued', 'session_revoked', 'account_disabled');--> statement-breakpoint
CREATE TABLE "sepherix"."console_security_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event" "sepherix"."console_security_event" NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "console_security_events_user_id_created_at_index" ON "sepherix"."console_security_events" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "console_security_events_created_at_index" ON "sepherix"."console_security_events" USING btree ("created_at");
--> statement-breakpoint
CREATE FUNCTION sepherix.audit_console_session() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO sepherix.console_security_events (event, user_id)
      VALUES ('session_issued', NEW.user_id);
  ELSIF OLD.revoked_at IS NULL AND NEW.revoked_at IS NOT NULL THEN
    INSERT INTO sepherix.console_security_events (event, user_id)
      VALUES ('session_revoked', NEW.user_id);
  END IF;
  RETURN NEW;
END
$$;
--> statement-breakpoint
CREATE FUNCTION sepherix.audit_console_account_disable() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  INSERT INTO sepherix.console_security_events (event, user_id)
    VALUES ('account_disabled', NEW.id);
  RETURN NEW;
END
$$;
--> statement-breakpoint
REVOKE ALL ON TABLE sepherix.console_security_events FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON FUNCTION sepherix.audit_console_session(),
  sepherix.audit_console_account_disable() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER audit_console_session
  AFTER INSERT OR UPDATE OF revoked_at ON sepherix.console_sessions
  FOR EACH ROW EXECUTE FUNCTION sepherix.audit_console_session();
--> statement-breakpoint
CREATE TRIGGER audit_console_account_disable
  AFTER UPDATE OF status ON sepherix.users
  FOR EACH ROW
  WHEN (OLD.status IS DISTINCT FROM NEW.status AND NEW.status = 'disabled')
  EXECUTE FUNCTION sepherix.audit_console_account_disable();
