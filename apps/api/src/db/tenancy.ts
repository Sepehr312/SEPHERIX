import { and, eq, sql } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import type { Pool } from "pg";
import { permits, type ConsolePrincipal, type Permission } from "../rbac.ts";
import { memberships, projects } from "./schema.ts";

type Database = NodePgDatabase;

type StaffCommand =
  | { operation: "invite"; subjectId: string; inviteDigest: string }
  | { operation: "accept"; inviteDigest: string }
  | { operation: "cancel"; subjectId: string }
  | { operation: "revoke"; subjectId: string; grantId?: string }
  | {
      operation: "assign" | "unassign";
      subjectId: string;
      projectId: string;
      grantId?: string;
    };

export class TenantAccessError extends Error {
  constructor(publiclyVisibleReason: "not_found" | "forbidden") {
    super(publiclyVisibleReason);
  }
}

export async function withAuthorizationTransaction<T>(
  pool: Pool,
  operation: (tx: Database) => Promise<T>,
) {
  const client = await pool.connect();
  let discard = false;
  try {
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
    const tx = drizzle(client);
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

// userId is supplied by the backend's authenticated Console principal.
export function createTenancy(pool: Pool) {
  function withUser<T>(
    userId: string,
    operation: (tx: Database) => Promise<T>,
  ) {
    return withAuthorizationTransaction(pool, async (tx) => {
      await tx.execute(sql`
        SELECT set_config('sepherix.user_id', ${userId}::uuid::text, true),
               set_config('sepherix.tenant_id', '', true),
               set_config('sepherix.project_id', '', true),
               set_config('sepherix.audit_actor_id', '', true),
               set_config('sepherix.audit_correlation_id', '', true)
      `);
      return operation(tx);
    });
  }

  function readProjectWithPermission(
    actor: ConsolePrincipal,
    tenantId: string,
    projectId: string,
    permission: Permission,
  ) {
    return withUser(actor.userId, async (tx) => {
      await tx.execute(sql`
        SELECT set_config('sepherix.tenant_id', ${tenantId}::uuid::text, true),
               set_config('sepherix.project_id', ${projectId}::uuid::text, true)
      `);
      // The membership and the RLS-protected project use the same snapshot.
      const [access] = await tx
        .select({
          role: memberships.role,
          project: {
            id: projects.id,
            tenantId: projects.tenantId,
            name: projects.name,
            status: projects.status,
            createdAt: projects.createdAt,
          },
        })
        .from(memberships)
        .leftJoin(
          projects,
          and(
            eq(projects.tenantId, memberships.tenantId),
            eq(projects.id, projectId),
          ),
        )
        .where(
          and(
            eq(memberships.userId, actor.userId),
            eq(memberships.tenantId, tenantId),
            eq(memberships.status, "active"),
          ),
        );
      if (!access) throw new TenantAccessError("not_found");
      if (
        !permits(actor, access.role, permission, {
          kind: "project",
          tenantId,
          projectId,
        })
      )
        throw new TenantAccessError("forbidden");
      if (!access.project) throw new TenantAccessError("not_found");
      return { role: access.role, project: access.project };
    });
  }

  return {
    resolveOwnedProjectScope(userId: string, projectId: string) {
      return withUser(userId, async (tx) => {
        const {
          rows: [scope],
        } = await tx.execute<{
          tenantId: string;
          projectId: string;
        }>(sql`
          SELECT tenant_id AS "tenantId", project_id AS "projectId"
          FROM sepherix.console_project_list()
          WHERE project_id = ${projectId}::uuid AND status IS NOT NULL
        `);
        if (!scope) throw new TenantAccessError("not_found");
        return scope;
      });
    },

    listProjects(userId: string) {
      return withUser(userId, async (tx) => {
        const { rows } = await tx.execute<{
          tenantId: string;
          projectId: string;
          name: string;
          status: "draft" | null;
        }>(sql`
          SELECT tenant_id AS "tenantId", project_id AS "projectId", name, status
          FROM sepherix.console_project_list()
        `);
        const [membership] = await tx
          .select({ userId: memberships.userId })
          .from(memberships)
          .where(eq(memberships.userId, userId))
          .limit(1);
        return {
          projects: rows.map(({ status, ...project }) =>
            status === null ? project : { ...project, status },
          ),
          canCreateFirstProject: !membership,
        };
      });
    },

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

    async readOwnedProject(
      userId: string,
      tenantId: string,
      projectId: string,
    ) {
      const access = await readProjectWithPermission(
        { kind: "console", userId },
        tenantId,
        projectId,
        "project:owner-read",
      );
      return access.project;
    },

    async readProject(
      actor: ConsolePrincipal,
      tenantId: string,
      projectId: string,
    ) {
      const { role, project } = await readProjectWithPermission(
        actor,
        tenantId,
        projectId,
        "project:read",
      );
      if (role === "owner") return project;
      return { id: project.id, tenantId: project.tenantId, name: project.name };
    },

    async manageStaff(
      sessionDigest: string,
      tenantId: string,
      command: StaffCommand,
      correlationId: string,
    ) {
      const { rows } = await pool.query<{ id: string | null }>(
        "SELECT sepherix.manage_staff($1, $2, $3, $4, $5, $6, $7, $8) AS id",
        [
          command.operation,
          sessionDigest,
          tenantId,
          "subjectId" in command ? command.subjectId : null,
          "projectId" in command ? command.projectId : null,
          "inviteDigest" in command ? command.inviteDigest : null,
          correlationId,
          "grantId" in command ? command.grantId : null,
        ],
      );
      return rows[0]?.id ?? null;
    },
  };
}
