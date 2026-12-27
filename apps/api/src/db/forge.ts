import { and, eq, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { Pool } from "pg";
import type { ConsolePrincipal } from "../rbac.ts";
import { registry, RegistryError } from "../registry/registry.ts";
import { forgeDraftRevisions, type projects } from "./schema.ts";
import { TenantAccessError, withAuthorizationTransaction } from "./tenancy.ts";

export const maxDraftRevision = 2_147_483_647;

type ProjectScope = { tenantId: string; projectId: string };
type DraftHead = Pick<
  typeof projects.$inferSelect,
  "projectType" | "draftRevision"
>;

export class DraftConflictError extends Error {
  constructor() {
    super("DRAFT_REVISION_CONFLICT");
  }
}

function assertRevision(revision: number, minimum: number) {
  if (
    !Number.isInteger(revision) ||
    revision < minimum ||
    revision > maxDraftRevision
  ) {
    throw new RangeError("Invalid draft revision");
  }
}

export function createForgeStorage(
  pool: Pool,
  releaseRegistry: Pick<typeof registry, "resolve"> = registry,
) {
  function withOwnerProject<T>(
    actor: ConsolePrincipal,
    scope: ProjectScope,
    operation: (tx: NodePgDatabase, project: DraftHead) => Promise<T>,
  ) {
    return withAuthorizationTransaction(pool, async (tx) => {
      await tx.execute(sql`
        SELECT set_config('sepherix.user_id', ${actor.userId}::uuid::text, true),
               set_config('sepherix.tenant_id', ${scope.tenantId}::uuid::text, true),
               set_config('sepherix.project_id', ${scope.projectId}::uuid::text, true)
      `);
      const {
        rows: [project],
      } = await tx.execute<DraftHead>(sql`
        SELECT project_type AS "projectType", draft_revision AS "draftRevision"
        FROM sepherix.read_forge_draft_head()
      `);
      if (!project) throw new TenantAccessError("not_found");
      return operation(tx, project);
    });
  }

  return {
    readDraft(actor: ConsolePrincipal, scope: ProjectScope, revision?: number) {
      return withOwnerProject(actor, scope, async (tx, project) => {
        if (revision !== undefined) assertRevision(revision, 1);
        const requested = revision ?? project.draftRevision;
        if (requested === null) return null;
        const [snapshot] = await tx
          .select()
          .from(forgeDraftRevisions)
          .where(
            and(
              eq(forgeDraftRevisions.tenantId, scope.tenantId),
              eq(forgeDraftRevisions.projectId, scope.projectId),
              eq(forgeDraftRevisions.revision, requested),
            ),
          );
        if (!snapshot && revision === undefined)
          throw new TenantAccessError("not_found");
        return snapshot ?? null;
      });
    },

    saveDraft(
      actor: ConsolePrincipal,
      scope: ProjectScope,
      expectedRevision: number,
      selection: unknown,
      upgradeThemeSchema = false,
    ) {
      return withOwnerProject(actor, scope, async (tx, project) => {
        assertRevision(expectedRevision, 0);
        if ((project.draftRevision ?? 0) !== expectedRevision)
          throw new DraftConflictError();
        let previousConfiguration;
        if (project.draftRevision !== null) {
          const [head] = await tx
            .select({ configuration: forgeDraftRevisions.configuration })
            .from(forgeDraftRevisions)
            .where(
              and(
                eq(forgeDraftRevisions.tenantId, scope.tenantId),
                eq(forgeDraftRevisions.projectId, scope.projectId),
                eq(forgeDraftRevisions.revision, project.draftRevision),
              ),
            );
          if (!head) throw new TenantAccessError("not_found");
          previousConfiguration = head.configuration;
        }

        const previousThemeVersion =
          previousConfiguration?.settingsSchemaVersions.theme;
        const configuration = releaseRegistry.resolve(selection, {
          storedProjectType: project.projectType ?? undefined,
          storedThemeV3:
            previousThemeVersion === 3
              ? previousConfiguration?.settings.theme
              : undefined,
        });
        const nextThemeVersion = configuration.settingsSchemaVersions.theme;
        if (
          !upgradeThemeSchema &&
          ((nextThemeVersion === 3 && previousThemeVersion !== 3) ||
            (nextThemeVersion === 2 &&
              previousThemeVersion !== undefined &&
              previousThemeVersion !== 2))
        ) {
          throw new RegistryError("INVALID_SELECTION", "/upgradeThemeSchema");
        }
        if (configuration.settings.template.logoAssetId !== undefined) {
          throw new RegistryError(
            "INVALID_SETTING",
            "/settings/template/logoAssetId",
          );
        }

        try {
          const { rows } = await tx.execute<{ revision: number }>(sql`
            SELECT sepherix.append_forge_draft(
              ${expectedRevision}::integer,
              ${configuration.projectType}::sepherix.project_type,
              ${JSON.stringify(configuration)}::jsonb
            ) AS revision
          `);
          const result = rows[0];
          if (!result) throw new Error("Missing stored draft revision");
          return { revision: result.revision, configuration };
        } catch (error) {
          const cause = error instanceof Error ? error.cause : undefined;
          if (typeof cause === "object" && cause !== null && "code" in cause) {
            if (cause.code === "SF001") throw new DraftConflictError();
            if (cause.code === "SF002")
              throw new RegistryError("PROJECT_TYPE_MISMATCH", "/templateRef");
            if (cause.code === "SF003")
              throw new TenantAccessError("not_found");
          }
          throw error;
        }
      });
    },
  };
}
