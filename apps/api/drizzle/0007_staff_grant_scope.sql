ALTER TABLE "sepherix"."staff_invitations" ADD CONSTRAINT "staff_invitations_grant_scope_unique" UNIQUE("tenant_id","target_user_id","id");
--> statement-breakpoint
ALTER TABLE "sepherix"."tenant_memberships" ADD CONSTRAINT "tenant_memberships_staff_grant_scope_fk" FOREIGN KEY ("tenant_id","user_id","staff_grant_id") REFERENCES "sepherix"."staff_invitations"("tenant_id","target_user_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sepherix"."tenant_memberships" DROP CONSTRAINT "tenant_memberships_staff_grant_id_staff_invitations_id_fk";
