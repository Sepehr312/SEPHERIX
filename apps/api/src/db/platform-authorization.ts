import { sql } from "drizzle-orm";
import type { Pool } from "pg";
import { permits, type Permission, type PlatformPrincipal } from "../rbac.ts";
import { withAuthorizationTransaction } from "./tenancy.ts";

// Use the dedicated platform pool. There is no platform login or HTTP route
// until the operational authentication and grant procedures are approved.
export function createPlatformAuthorization(pool: Pool) {
  return async (actor: PlatformPrincipal, permission: Permission) => {
    if (actor.kind !== "platform" || permission !== "platform:status-read")
      return false;
    return withAuthorizationTransaction(pool, async (tx) => {
      await tx.execute(sql`
        SELECT set_config('sepherix.platform_user_id', ${actor.userId}::uuid::text, true)
      `);
      const { rows } = await tx.execute<{ active: boolean }>(sql`
        SELECT sepherix.has_platform_admin_grant() AS active
      `);
      return (
        rows[0]?.active === true &&
        permits(actor, "platform_admin", permission, { kind: "platform" })
      );
    });
  };
}
