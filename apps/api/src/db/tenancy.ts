import { and, eq, sql } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import type { Pool } from "pg";
import { memberships, projects } from "./schema.ts";

type Database = NodePgDatabase;

export class TenantAccessError extends Error {
  constructor(publiclyVisibleReason: "not_found" | "forbidden") {
    super(publiclyVisibleReason);
  }
}

// userId is supplied by the backend's authenticated Console principal.
export function createTenancy(pool: Pool) {
  async function withUser<T>(
    userId: string,
    operation: (tx: Database) => Promise<T>,
  ) {
    const client = await pool.connect();
    let discard = false;
    try {
      await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
      const tx = drizzle(client);
      await tx.execute(sql`
        SELECT set_config('sepherix.user_id', ${userId}::uuid::text, true),
               set_config('sepherix.tenant_id', '', true),
               set_config('sepherix.project_id', '', true)
      `);
      const result = await operation(tx);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      try {
        await client.query("ROLLBACK");
      } catch {
        discard = true;
      }
      throw error;
    } finally {
      client.release(discard);
    }
  }

  return {
    readFirstOwnedProject(userId: string) {
      return withUser(userId, async (tx) => {
        const { rows } = await tx.execute<{
          tenantId: string;
          projectId: string;
          name: string;
        }>(sql`
          SELECT tenant_id AS "tenantId", project_id AS "projectId", name
          FROM sepherix.first_owned_project()
        `);
        return rows[0] ?? null;
      });
    },

    bootstrap(
      userId: string,
      request: {
        requestId: string;
        tenantName: string;
        projectName: string;
      },
    ) {
      return withUser(userId, async (tx) => {
        const { rows } = await tx.execute<{
          tenantId: string;
          projectId: string;
        }>(sql`
          SELECT tenant_id AS "tenantId", project_id AS "projectId"
          FROM sepherix.bootstrap_tenant(
            ${request.requestId}::uuid, ${request.tenantName}, ${request.projectName}
          )
        `);
        const result = rows[0];
        if (!result) throw new Error("Missing tenant bootstrap result");
        return result;
      });
    },

    readOwnedProject(userId: string, tenantId: string, projectId: string) {
      return withUser(userId, async (tx) => {
        const [membership] = await tx
          .select({ role: memberships.role })
          .from(memberships)
          .where(
            and(
              eq(memberships.userId, userId),
              eq(memberships.tenantId, tenantId),
              eq(memberships.status, "active"),
            ),
          );
        if (!membership) throw new TenantAccessError("not_found");
        if (membership.role !== "owner")
          throw new TenantAccessError("forbidden");

        await tx.execute(sql`
          SELECT set_config('sepherix.tenant_id', ${tenantId}::uuid::text, true),
                 set_config('sepherix.project_id', ${projectId}::uuid::text, true)
        `);
        const [project] = await tx
          .select()
          .from(projects)
          .where(
            and(eq(projects.tenantId, tenantId), eq(projects.id, projectId)),
          );
        if (!project) throw new TenantAccessError("not_found");
        return project;
      });
    },
  };
}
