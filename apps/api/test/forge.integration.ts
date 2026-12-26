import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import pg from "pg";
import { readConfig } from "../src/config.ts";
import { createForgeStorage, DraftConflictError } from "../src/db/forge.ts";
import { createTenancy, TenantAccessError } from "../src/db/tenancy.ts";
import {
  projectTypes,
  rendererRef,
  templateId,
  type ProjectType,
} from "../src/registry/catalog.ts";
import { RegistryError } from "../src/registry/registry.ts";

function selection(type: ProjectType) {
  return {
    templateRef: { id: templateId(type), version: "1.0.0" },
    themeRef: { id: "store-default", version: "1.0.0" },
    rendererRef,
    moduleRefs: [{ id: type, version: "1.0.0" }],
  };
}

test("Forge drafts preserve exclusive type and immutable scoped revisions", async (t) => {
  const config = readConfig(process.env).postgres;
  assert.match(config.database, /^sepherix_test_[a-z0-9_]+$/);
  const url = new URL(process.env.MIGRATION_DATABASE_URL ?? "");
  assert.equal(url.username, "sepherix_migrator");
  assert.equal(url.pathname, `/${config.database}`);
  assert.equal(url.hostname, config.host);
  assert.equal(url.port, String(config.port));
  const migration = new pg.Pool({ connectionString: url.href });
  const runtime = new pg.Pool({ ...config, max: 2 });
  const platform = new pg.Pool({
    ...config,
    user: "sepherix_platform",
    password: process.env.POSTGRES_PLATFORM_PASSWORD,
  });
  t.after(() => Promise.all([migration.end(), runtime.end(), platform.end()]));

  const tenancy = createTenancy(runtime);
  const forge = createForgeStorage(runtime);
  const makeActor = () => ({ kind: "console" as const, userId: randomUUID() });
  const owner = makeActor();
  const otherOwner = makeActor();
  const staff = makeActor();
  await migration.query(
    "INSERT INTO sepherix.users (id) SELECT unnest($1::uuid[])",
    [[owner.userId, otherOwner.userId, staff.userId]],
  );
  const makeRequest = () => ({
    requestId: randomUUID(),
    tenantName: "Forge test",
    projectName: "Unconfigured",
  });
  const first = await tenancy.bootstrap(owner.userId, makeRequest());
  const other = await tenancy.bootstrap(otherOwner.userId, makeRequest());

  async function newProject() {
    const projectId = randomUUID();
    await migration.query(
      "INSERT INTO sepherix.projects (id, tenant_id, name) VALUES ($1, $2, 'Unconfigured')",
      [projectId, first.tenantId],
    );
    return { tenantId: first.tenantId, projectId };
  }

  await t.test(
    "all three types are explicitly selected and normalized",
    async () => {
      for (const type of projectTypes) {
        const scope = await newProject();
        assert.equal(await forge.readDraft(owner, scope), null);
        await assert.rejects(
          forge.saveDraft(owner, scope, 0, {}),
          RegistryError,
        );
        assert.equal(await forge.readDraft(owner, scope), null);
        const result = await forge.saveDraft(owner, scope, 0, selection(type));
        assert.equal(result.revision, 1);
        const snapshot = await forge.readDraft(owner, scope);
        assert.deepEqual(snapshot?.configuration, result.configuration);
        assert.equal(snapshot?.projectType, type);
        assert.equal(snapshot.configuration.configSchemaVersion, 1);
        assert.equal(
          snapshot.configuration.settingsSchemaVersions.modules[type],
          1,
        );
        assert.deepEqual(
          snapshot.configuration.moduleRefs,
          selection(type).moduleRefs,
        );
      }
    },
  );

  await t.test(
    "concurrent saves, retries and type changes preserve history",
    async () => {
      const decisions = await Promise.allSettled([
        forge.saveDraft(owner, first, 0, selection("physical")),
        forge.saveDraft(owner, first, 0, selection("digital")),
      ]);
      const accepted = decisions.filter(
        (decision) => decision.status === "fulfilled",
      );
      const rejected = decisions.filter(
        (decision) => decision.status === "rejected",
      );
      assert.equal(accepted.length, 1);
      assert.equal(rejected.length, 1);
      assert.ok(rejected[0]?.reason instanceof DraftConflictError);
      const original = await forge.readDraft(owner, first);
      assert.ok(original);
      const { projectType } = original;
      await assert.rejects(
        forge.saveDraft(owner, first, 0, selection(projectType)),
        DraftConflictError,
      );
      await assert.rejects(
        forge.saveDraft(owner, first, 1, selection("services")),
        {
          code: "PROJECT_TYPE_MISMATCH",
        },
      );
      await assert.rejects(
        forge.saveDraft(owner, first, 1, {
          ...selection(projectType),
          settings: { template: { logoAssetId: randomUUID() } },
        }),
        { code: "INVALID_SETTING" },
      );
      const updated = await forge.saveDraft(owner, first, 1, {
        ...selection(projectType),
        settings: { template: { displayName: "Second version" } },
      });
      assert.equal(updated.revision, 2);
      assert.equal(
        (await forge.readDraft(owner, first))?.configuration.settings.template
          .displayName,
        "Second version",
      );
      assert.deepEqual(await forge.readDraft(owner, first, 1), original);
      assert.equal(await forge.readDraft(owner, first, 3), null);
      await assert.rejects(
        migration.query(
          "UPDATE sepherix.projects SET project_type = 'services' WHERE id = $1",
          [first.projectId],
        ),
        { code: "SF002" },
      );
      await assert.rejects(
        migration.query(
          "UPDATE sepherix.projects SET draft_revision = 1 WHERE id = $1",
          [first.projectId],
        ),
        { code: "SF001" },
      );
      await assert.rejects(
        migration.query(
          "UPDATE sepherix.forge_draft_revisions SET configuration = configuration WHERE project_id = $1",
          [first.projectId],
        ),
        { code: "55000" },
      );
      await assert.rejects(
        migration.query(
          "DELETE FROM sepherix.forge_draft_revisions WHERE project_id = $1",
          [first.projectId],
        ),
        { code: "55000" },
      );
    },
  );

  async function asRuntime<T>(
    userId: string,
    scope: typeof first,
    operation: (client: pg.PoolClient) => Promise<T>,
  ) {
    const client = await runtime.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        "SELECT set_config('sepherix.user_id', $1, true), set_config('sepherix.tenant_id', $2, true), set_config('sepherix.project_id', $3, true)",
        [userId, scope.tenantId, scope.projectId],
      );
      return await operation(client);
    } finally {
      try {
        await client.query("ROLLBACK");
      } finally {
        client.release();
      }
    }
  }

  await t.test(
    "a failed snapshot insert rolls back its type and head and a deferred head requires a snapshot",
    async () => {
      const scope = await newProject();
      await assert.rejects(
        asRuntime(owner.userId, scope, (client) =>
          client.query(
            "SELECT sepherix.append_forge_draft(0, 'physical', '{}'::jsonb)",
          ),
        ),
        { code: "23514" },
      );
      assert.deepEqual(
        (
          await migration.query(
            "SELECT project_type, draft_revision FROM sepherix.projects WHERE id = $1",
            [scope.projectId],
          )
        ).rows,
        [{ project_type: null, draft_revision: null }],
      );
      assert.equal(
        (
          await migration.query(
            "SELECT revision FROM sepherix.forge_draft_revisions WHERE project_id = $1",
            [scope.projectId],
          )
        ).rowCount,
        0,
      );
      await assert.rejects(
        migration.query(
          "UPDATE sepherix.projects SET project_type = 'physical', draft_revision = 1 WHERE id = $1",
          [scope.projectId],
        ),
        { code: "23503" },
      );
      assert.equal(
        (await forge.saveDraft(owner, scope, 0, selection("physical")))
          .revision,
        1,
      );
    },
  );

  await t.test(
    "tenant, project, account and role boundaries apply before validation",
    async () => {
      await forge.saveDraft(otherOwner, other, 0, selection("services"));
      await migration.query(
        "INSERT INTO sepherix.tenant_memberships (tenant_id, user_id, role) VALUES ($1, $2, 'staff')",
        [first.tenantId, staff.userId],
      );
      await migration.query(
        `WITH audit_context AS MATERIALIZED (
          SELECT set_config('sepherix.audit_actor_id', $1, true),
                 set_config('sepherix.audit_correlation_id', $2, true)
        )
        INSERT INTO sepherix.project_staff_assignments (tenant_id, project_id, user_id)
        SELECT $3, $4, $5 FROM audit_context`,
        [
          owner.userId,
          randomUUID(),
          first.tenantId,
          first.projectId,
          staff.userId,
        ],
      );
      await asRuntime(staff.userId, first, async (client) => {
        assert.equal(
          (await client.query("SELECT id FROM sepherix.projects")).rowCount,
          1,
        );
        await assert.rejects(
          client.query("SELECT draft_revision FROM sepherix.projects"),
          { code: "42501" },
        );
      });
      for (const [actor, scope] of [
        [owner, other],
        [staff, first],
        [owner, { tenantId: first.tenantId, projectId: other.projectId }],
        [owner, { tenantId: first.tenantId, projectId: randomUUID() }],
      ] as const) {
        await assert.rejects(forge.readDraft(actor, scope), TenantAccessError);
        await assert.rejects(
          forge.saveDraft(actor, scope, 0, {}),
          TenantAccessError,
        );
        await asRuntime(actor.userId, scope, async (client) => {
          assert.equal(
            (
              await client.query(
                "SELECT revision FROM sepherix.forge_draft_revisions",
              )
            ).rowCount,
            0,
          );
          await assert.rejects(
            client.query(
              "SELECT sepherix.append_forge_draft(0, 'physical', '{}'::jsonb)",
            ),
            { code: "SF003" },
          );
        });
      }
      await migration.query(
        "UPDATE sepherix.users SET status = 'disabled' WHERE id = $1",
        [otherOwner.userId],
      );
      await assert.rejects(
        forge.readDraft(otherOwner, other),
        TenantAccessError,
      );
      assert.equal(
        (
          await runtime.query(
            "SELECT revision FROM sepherix.forge_draft_revisions",
          )
        ).rowCount,
        0,
      );
      await assert.rejects(
        runtime.query("UPDATE sepherix.forge_draft_revisions SET revision = 9"),
        { code: "42501" },
      );
      await assert.rejects(
        platform.query("SELECT revision FROM sepherix.forge_draft_revisions"),
        { code: "42501" },
      );
      await assert.rejects(
        platform.query("SELECT * FROM sepherix.read_forge_draft_head()"),
        { code: "42501" },
      );
      await assert.rejects(
        platform.query(
          "SELECT sepherix.append_forge_draft(0, 'physical', '{}'::jsonb)",
        ),
        { code: "42501" },
      );
      await assert.rejects(
        migration.query(
          `INSERT INTO sepherix.forge_draft_revisions (tenant_id, project_id, project_type, revision, configuration)
       SELECT $1, project_id, project_type, 9, configuration FROM sepherix.forge_draft_revisions WHERE project_id = $2`,
          [first.tenantId, other.projectId],
        ),
        { code: "23503" },
      );
    },
  );
});
