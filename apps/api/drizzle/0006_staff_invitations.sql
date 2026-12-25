CREATE TABLE "sepherix"."staff_invitations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"target_user_id" uuid NOT NULL,
	"invited_by" uuid NOT NULL,
	"digest" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"accepted_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "staff_invitations_digest_unique" UNIQUE("digest"),
	CONSTRAINT "staff_invitation_digest" CHECK ("sepherix"."staff_invitations"."digest" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "staff_invitation_target" CHECK ("sepherix"."staff_invitations"."target_user_id" <> "sepherix"."staff_invitations"."invited_by"),
	CONSTRAINT "staff_invitation_state" CHECK ("sepherix"."staff_invitations"."expires_at" > "sepherix"."staff_invitations"."created_at"
        AND num_nonnulls("sepherix"."staff_invitations"."accepted_at", "sepherix"."staff_invitations"."revoked_at") <= 1)
);
--> statement-breakpoint
ALTER TABLE "sepherix"."staff_invitations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "sepherix"."tenant_memberships" ADD COLUMN "staff_grant_id" uuid;--> statement-breakpoint
ALTER TABLE "sepherix"."staff_invitations" ADD CONSTRAINT "staff_invitations_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "sepherix"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sepherix"."staff_invitations" ADD CONSTRAINT "staff_invitations_target_user_id_users_id_fk" FOREIGN KEY ("target_user_id") REFERENCES "sepherix"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sepherix"."staff_invitations" ADD CONSTRAINT "staff_invitations_invited_by_users_id_fk" FOREIGN KEY ("invited_by") REFERENCES "sepherix"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "staff_invitations_tenant_id_target_user_id_index" ON "sepherix"."staff_invitations" USING btree ("tenant_id","target_user_id");--> statement-breakpoint
ALTER TABLE "sepherix"."tenant_memberships" ADD CONSTRAINT "tenant_memberships_staff_grant_id_staff_invitations_id_fk" FOREIGN KEY ("staff_grant_id") REFERENCES "sepherix"."staff_invitations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE sepherix.staff_invitations FORCE ROW LEVEL SECURITY;
CREATE POLICY invitation_migration ON sepherix.staff_invitations
  TO sepherix_migrator USING (true);

CREATE FUNCTION sepherix.manage_staff(
  operation text, session_key text, tenant_key uuid, subject_key uuid,
  project_key uuid, invite_key text, correlation uuid, grant_key uuid DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  actor uuid;
  owner_id uuid;
  target_id uuid := subject_key;
  invitation sepherix.staff_invitations%ROWTYPE;
  session_start timestamptz;
  session_end timestamptz;
  event_time timestamptz;
  result_id uuid;
  membership_changed boolean;
  current_grant uuid;
  action_name text;
  prior_user text := coalesce(current_setting('sepherix.user_id', true), '');
  prior_actor text := coalesce(current_setting('sepherix.audit_actor_id', true), '');
  prior_correlation text := coalesce(current_setting('sepherix.audit_correlation_id', true), '');
BEGIN
  IF correlation IS NULL OR operation IS NULL OR operation NOT IN
    ('invite', 'accept', 'cancel', 'assign', 'unassign', 'revoke') THEN
    RETURN NULL;
  END IF;

  -- Serialize lifecycle changes within one tenant, including initial invites.
  PERFORM FROM sepherix.tenants WHERE id = tenant_key AND status = 'active' FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;

  SELECT s.user_id INTO actor FROM sepherix.console_sessions AS s WHERE s.digest = session_key;
  IF NOT FOUND THEN RETURN NULL; END IF;

  IF operation = 'accept' OR operation = 'cancel' THEN
    SELECT * INTO invitation FROM sepherix.staff_invitations
      WHERE tenant_id = tenant_key
        AND ((operation = 'accept' AND digest = invite_key AND target_user_id = actor)
          OR (operation = 'cancel' AND id = subject_key))
      FOR UPDATE;
    IF NOT FOUND OR invitation.revoked_at IS NOT NULL OR invitation.accepted_at IS NOT NULL THEN
      RETURN NULL;
    END IF;
    target_id := invitation.target_user_id;
  END IF;

  owner_id := CASE WHEN operation = 'accept' THEN invitation.invited_by ELSE actor END;
  IF target_id IS NULL OR target_id = owner_id THEN RETURN NULL; END IF;
  PERFORM FROM sepherix.users WHERE id IN (owner_id, target_id) ORDER BY id FOR SHARE;
  PERFORM FROM sepherix.users WHERE id = owner_id AND status = 'active';
  IF NOT FOUND THEN RETURN NULL; END IF;
  PERFORM FROM sepherix.users WHERE id = target_id AND (status = 'active' OR operation IN ('cancel', 'revoke', 'unassign'));
  IF NOT FOUND THEN RETURN NULL; END IF;
  PERFORM FROM sepherix.tenant_memberships
    WHERE tenant_id = tenant_key AND user_id = owner_id AND role = 'owner' AND status = 'active'
    FOR SHARE;
  IF NOT FOUND THEN RETURN NULL; END IF;

  SELECT s.created_at, s.expires_at INTO session_start, session_end
    FROM sepherix.console_sessions AS s
    WHERE s.digest = session_key AND s.user_id = actor AND s.revoked_at IS NULL
    FOR SHARE;
  event_time := clock_timestamp();
  IF NOT FOUND OR session_end <= event_time OR session_start > event_time OR
    (operation <> 'accept' AND session_start < event_time - interval '5 minutes') THEN
    RETURN NULL;
  END IF;

  result_id := target_id;
  IF operation IN ('invite', 'accept') THEN
    IF EXISTS (
      SELECT FROM sepherix.tenant_memberships WHERE tenant_id = tenant_key AND user_id = target_id
        AND (role <> 'staff' OR status <> 'disabled')
    ) THEN RETURN NULL; END IF;
  ELSIF operation IN ('assign', 'unassign', 'revoke') THEN
    -- Delayed mutations from a previous grant must fail after re-invitation.
    SELECT staff_grant_id INTO current_grant FROM sepherix.tenant_memberships
      WHERE tenant_id = tenant_key AND user_id = target_id AND role = 'staff'
      FOR SHARE;
    IF grant_key IS DISTINCT FROM current_grant THEN RETURN NULL; END IF;
  END IF;

  CASE operation
    WHEN 'invite' THEN
      IF invite_key IS NULL OR invite_key !~ '^[0-9a-f]{64}$' OR EXISTS (
        SELECT FROM sepherix.staff_invitations
          WHERE tenant_id = tenant_key AND target_user_id = target_id AND expires_at > event_time
            AND accepted_at IS NULL AND revoked_at IS NULL
      ) THEN RETURN NULL; END IF;
      INSERT INTO sepherix.staff_invitations (tenant_id, target_user_id, invited_by, digest, created_at, expires_at)
        VALUES (tenant_key, target_id, actor, invite_key, event_time, event_time + interval '24 hours')
        RETURNING id INTO result_id;
      action_name := 'staff_invited';
    WHEN 'accept' THEN
      IF invitation.expires_at <= event_time THEN RETURN NULL; END IF;
      INSERT INTO sepherix.tenant_memberships (tenant_id, user_id, role, staff_grant_id)
        VALUES (tenant_key, target_id, 'staff', invitation.id)
        ON CONFLICT (tenant_id, user_id) DO UPDATE
        SET status = 'active', staff_grant_id = EXCLUDED.staff_grant_id
        WHERE tenant_memberships.role = 'staff' AND tenant_memberships.status = 'disabled';
      IF NOT FOUND THEN RETURN NULL; END IF;
      UPDATE sepherix.staff_invitations SET accepted_at = event_time WHERE id = invitation.id;
      action_name := 'staff_invitation_accepted';
    WHEN 'cancel' THEN
      IF invitation.expires_at <= event_time THEN RETURN NULL; END IF;
      UPDATE sepherix.staff_invitations SET revoked_at = event_time WHERE id = invitation.id;
      action_name := 'staff_invitation_revoked';
    WHEN 'revoke' THEN
      PERFORM set_config('sepherix.audit_actor_id', actor::text, true),
              set_config('sepherix.audit_correlation_id', correlation::text, true);
      UPDATE sepherix.tenant_memberships SET status = 'disabled'
        WHERE tenant_id = tenant_key AND user_id = target_id AND role = 'staff' AND status = 'active';
      membership_changed := FOUND;
      PERFORM set_config('sepherix.audit_actor_id', prior_actor, true),
              set_config('sepherix.audit_correlation_id', prior_correlation, true);
      IF NOT membership_changed THEN RETURN NULL; END IF;
      action_name := 'staff_membership_revoked';
    ELSE
      PERFORM set_config('sepherix.user_id', actor::text, true);
      IF NOT sepherix.change_staff_assignment(tenant_key, project_key, target_id, operation = 'assign', correlation) THEN
        result_id := NULL;
      END IF;
      PERFORM set_config('sepherix.user_id', prior_user, true);
      RETURN result_id;
  END CASE;

  INSERT INTO sepherix.rbac_audit_events (actor_id, target_user_id, tenant_id, action, correlation_id)
    VALUES (actor, target_id, tenant_key, action_name, correlation);
  RETURN result_id;
END
$$;
REVOKE ALL ON FUNCTION sepherix.manage_staff(text, text, uuid, uuid, uuid, text, uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION sepherix.manage_staff(text, text, uuid, uuid, uuid, text, uuid, uuid) TO sepherix_runtime;
REVOKE EXECUTE ON FUNCTION sepherix.change_staff_assignment(uuid, uuid, uuid, boolean, uuid) FROM sepherix_runtime;
