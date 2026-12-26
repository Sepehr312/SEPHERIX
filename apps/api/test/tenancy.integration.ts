import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { readMigrationFiles } from "drizzle-orm/migrator";
import pg from "pg";
import { readConfig } from "../src/config.ts";
import { createPlatformAuthorization } from "../src/db/platform-authorization.ts";
import { createTenancy } from "../src/db/tenancy.ts";

function causedByPostgres(code: string) {
  return (error: unknown) =>
    error instanceof Error &&
    error.cause instanceof pg.DatabaseError &&
    error.cause.code === code;
}

test("PostgreSQL tenant foundation under separate login roles", async (t) => {
  const config = readConfig(process.env).postgres;
  assert.match(config.database, /^sepherix_test_[a-z0-9_]+$/);
  const migrationUrl = process.env.MIGRATION_DATABASE_URL;
  assert.ok(
    migrationUrl,
    "Set MIGRATION_DATABASE_URL for the synthetic test database",
  );
  const url = new URL(migrationUrl);
  assert.equal(url.pathname, `/${config.database}`);
  assert.equal(url.username, "sepherix_migrator");
  assert.equal(url.hostname, config.host);
  assert.equal(url.port, String(config.port));

  const migration = new pg.Pool({ connectionString: migrationUrl });
  const runtime = new pg.Pool({ ...config, max: 1 });
  const concurrent = new pg.Pool({ ...config, max: 2 });
  const platform = new pg.Pool({
    ...config,
    user: "sepherix_platform",
    password: process.env.POSTGRES_PLATFORM_PASSWORD ?? "",
    max: 1,
  });
  t.after(() =>
    Promise.all([
      migration.end(),
      runtime.end(),
      concurrent.end(),
      platform.end(),
    ]),
  );
  const tenancy = createTenancy(runtime);
  const parallelTenancy = createTenancy(concurrent);
  const [alice, bob, staff, retryUser, raceUser, disabled] = [
    randomUUID(),
    randomUUID(),
    randomUUID(),
    randomUUID(),
    randomUUID(),
    randomUUID(),
  ] as const;
  await migration.query(
    `INSERT INTO sepherix.users (id)
     SELECT unnest($1::uuid[])`,
    [[alice, bob, staff, retryUser, raceUser, disabled]],
  );
  await migration.query(
    "UPDATE sepherix.users SET status = 'disabled' WHERE id = $1",
    [disabled],
  );

  const makeRequest = () => ({
    requestId: randomUUID(),
    tenantName: randomUUID(),
    projectName: "First draft",
  });
  const aliceRequest = makeRequest();
  const [a, repeated, b] = await Promise.all([
    parallelTenancy.bootstrap(alice, aliceRequest),
    parallelTenancy.bootstrap(alice, aliceRequest),
    parallelTenancy.bootstrap(bob, makeRequest()),
  ]);
  assert.deepEqual(repeated, a);
  assert.notEqual(a.tenantId, b.tenantId);
  assert.notEqual(a.projectId, b.projectId);
  const extra = randomUUID();
  await migration.query(
    "INSERT INTO sepherix.projects (id, tenant_id, name) VALUES ($1, $2, 'Second draft')",
    [extra, a.tenantId],
  );
  await migration.query(
    "INSERT INTO sepherix.tenant_memberships (tenant_id, user_id, role) VALUES ($1, $2, 'staff')",
    [a.tenantId, staff],
  );

  await t.test(
    "catalog and grants enforce role and policy boundaries",
    async () => {
      const { rows } = await runtime.query(`
      SELECT current_user AS role, rolsuper, rolbypassrls, rolcreaterole, rolcreatedb,
        pg_has_role('sepherix_migrator', 'MEMBER') AS migration_membership,
        has_database_privilege(current_database(), 'CREATE') AS database_create,
        has_database_privilege(current_database(), 'TEMP') AS database_temp,
        has_schema_privilege('sepherix', 'CREATE') AS schema_create,
        has_schema_privilege('sepherix_migrations', 'USAGE') AS ledger_usage,
        has_table_privilege('sepherix.projects', 'TRUNCATE') AS project_truncate
      FROM pg_roles WHERE rolname = current_user`);
      assert.deepEqual(rows, [
        {
          role: "sepherix_runtime",
          rolsuper: false,
          rolbypassrls: false,
          rolcreaterole: false,
          rolcreatedb: false,
          migration_membership: false,
          database_create: false,
          database_temp: false,
          schema_create: false,
          ledger_usage: false,
          project_truncate: false,
        },
      ]);
      const listPermission = await migration.query(`
        SELECT
          has_function_privilege('sepherix_runtime', 'sepherix.console_project_list()', 'EXECUTE') AS runtime,
          has_function_privilege('sepherix_platform', 'sepherix.console_project_list()', 'EXECUTE') AS platform
      `);
      assert.deepEqual(listPermission.rows, [
        { runtime: true, platform: false },
      ]);
      assert.deepEqual(
        (await runtime.query("SELECT * FROM sepherix.console_project_list()"))
          .rows,
        [],
      );
      const tables = await migration.query(`
      SELECT relname, relrowsecurity, relforcerowsecurity, pg_get_userbyid(relowner) AS owner
      FROM pg_class WHERE relnamespace = 'sepherix'::regnamespace AND relkind = 'r'
      ORDER BY relname`);
      assert.equal(tables.rowCount, 15);
      for (const row of tables.rows) {
        const protectedTable = [
          "users",
          "tenants",
          "projects",
          "tenant_memberships",
          "platform_role_grants",
          "project_staff_assignments",
          "rbac_audit_events",
          "staff_invitations",
          "forge_draft_revisions",
        ].includes(row.relname);
        assert.equal(row.owner, "sepherix_migrator");
        assert.equal(row.relrowsecurity, protectedTable);
        assert.equal(row.relforcerowsecurity, protectedTable);
      }
      const policies = await migration.query(`
      SELECT policyname FROM pg_policies WHERE schemaname = 'sepherix'
      ORDER BY policyname`);
      assert.deepEqual(
        policies.rows.map((row) => row.policyname),
        [
          "assignment_migration",
          "audit_insert",
          "audit_read",
          "forge_draft_migration",
          "forge_draft_owner_read",
          "invitation_migration",
          "membership_migration",
          "membership_self",
          "platform_grant_migration",
          "project_migration",
          "project_scope",
          "tenant_migration",
          "tenant_scope",
          "user_migration",
          "user_self",
        ],
      );
      const ledger = await migration.query(
        "SELECT hash FROM sepherix_migrations.__drizzle_migrations ORDER BY created_at",
      );
      assert.deepEqual(
        ledger.rows.map((row) => row.hash),
        readMigrationFiles({ migrationsFolder: "drizzle" }).map(
          (entry) => entry.hash,
        ),
      );

      for (const query of [
        "SELECT * FROM sepherix.console_sessions",
        "SELECT * FROM sepherix.console_security_events",
        "INSERT INTO sepherix.console_security_events (event, user_id) VALUES ('session_issued', gen_random_uuid())",
        "DELETE FROM sepherix.console_security_events",
        "SELECT * FROM sepherix.external_identities",
        "SELECT * FROM sepherix.tenant_bootstraps",
        "CREATE TABLE sepherix.unexpected (id int)",
        "CREATE TEMP TABLE unexpected (id int)",
        "TRUNCATE sepherix.projects",
        "UPDATE sepherix.projects SET tenant_id = NULL",
        "DELETE FROM sepherix.tenant_memberships",
        "SET ROLE sepherix_migrator",
        "SET ROLE sepherix_platform",
        "SELECT * FROM sepherix.project_staff_assignments",
        "SELECT * FROM sepherix.platform_role_grants",
        "DELETE FROM sepherix.rbac_audit_events",
        "SELECT * FROM sepherix.rbac_audit_events",
        "SELECT * FROM sepherix.staff_invitations",
        "SELECT sepherix.change_staff_assignment(NULL, NULL, NULL, true, NULL)",
        "SELECT sepherix.has_platform_admin_grant()",
      ]) {
        await assert.rejects(runtime.query(query), { code: "42501" });
      }
      await assert.rejects(
        runtime.query(
          "INSERT INTO sepherix.tenant_memberships (tenant_id, user_id, role) VALUES ($1, $2, 'owner')",
          [b.tenantId, alice],
        ),
        { code: "42501" },
      );
    },
  );

  await t.test(
    "application scope, role denial and unfiltered RLS on one reused connection",
    async () => {
      const first = await runtime.query("SELECT pg_backend_pid() AS pid");
      const fetchProjects = "SELECT id FROM sepherix.projects ORDER BY id";
      assert.equal(
        (await tenancy.readOwnedProject(alice, a.tenantId, a.projectId)).status,
        "draft",
      );
      assert.equal(
        (await tenancy.readOwnedProject(bob, b.tenantId, b.projectId)).tenantId,
        b.tenantId,
      );
      await assert.rejects(
        tenancy.readOwnedProject(alice, b.tenantId, b.projectId),
        /not_found/,
      );
      await assert.rejects(
        tenancy.readOwnedProject(alice, a.tenantId, b.projectId),
        /not_found/,
      );
      await assert.rejects(
        tenancy.readOwnedProject(staff, a.tenantId, a.projectId),
        /forbidden/,
      );
      for (const [user, tenant, project, ids] of [
        [alice, a.tenantId, a.projectId, [a.projectId]],
        [bob, b.tenantId, b.projectId, [b.projectId]],
        [alice, b.tenantId, b.projectId, []],
        [alice, a.tenantId, b.projectId, []],
        [staff, a.tenantId, a.projectId, []],
      ] as const) {
        const client = await runtime.connect();
        try {
          await client.query("BEGIN");
          await client.query(
            `
          SELECT set_config('sepherix.user_id', $1, true),
                 set_config('sepherix.tenant_id', $2, true),
                 set_config('sepherix.project_id', $3, true)`,
            [user, tenant, project],
          );
          assert.deepEqual(
            (await client.query(fetchProjects)).rows.map((row) => row.id),
            ids,
          );
          const memberships = await client.query(
            "SELECT user_id FROM sepherix.tenant_memberships",
          );
          assert.deepEqual(memberships.rows, [{ user_id: user }]);
          await client.query(user === alice ? "COMMIT" : "ROLLBACK");
        } finally {
          client.release();
        }
        assert.equal((await runtime.query(fetchProjects)).rowCount, 0);
        assert.equal(
          (await runtime.query("SELECT * FROM sepherix.tenant_memberships"))
            .rowCount,
          0,
        );
      }
      assert.deepEqual(
        (await runtime.query("SELECT pg_backend_pid() AS pid")).rows,
        first.rows,
      );
      await migration.query(
        "UPDATE sepherix.tenant_memberships SET status = 'disabled' WHERE tenant_id = $1 AND user_id = $2",
        [b.tenantId, bob],
      );
      await assert.rejects(
        tenancy.readOwnedProject(bob, b.tenantId, b.projectId),
        /not_found/,
      );
    },
  );

  await t.test(
    "identity uniqueness and Console session storage constraints",
    async () => {
      const identity = ["https://issuer.example.test", randomUUID(), alice];
      const insertIdentity =
        "INSERT INTO sepherix.external_identities (issuer, subject, user_id) VALUES ($1, $2, $3)";
      await migration.query(insertIdentity, identity);
      await assert.rejects(
        migration.query(insertIdentity, [identity[0], identity[1], bob]),
        {
          code: "23505",
        },
      );
      const insertSession = `
      INSERT INTO sepherix.console_sessions (digest, user_id, expires_at)
      VALUES ($1, $2, now() + $3::interval)`;
      const digest =
        randomUUID().replaceAll("-", "") + randomUUID().replaceAll("-", "");
      await migration.query(insertSession, [digest, alice, "1 minute"]);
      await assert.rejects(
        migration.query(insertSession, ["not-a-digest", alice, "1 minute"]),
        {
          code: "23514",
        },
      );
      await assert.rejects(
        migration.query(insertSession, [digest, bob, "1 minute"]),
        {
          code: "23505",
        },
      );
      await assert.rejects(
        migration.query(insertSession, [
          ("a" + digest.slice(1)).slice(0, 63) +
            (digest[62] === "a" ? "b" : "a"),
          alice,
          "-1 minute",
        ]),
        {
          code: "23514",
        },
      );
    },
  );

  await t.test("idempotency, ownership constraints and rollback", async () => {
    assert.deepEqual(await tenancy.bootstrap(alice, aliceRequest), a);
    await assert.rejects(
      tenancy.bootstrap(alice, { ...aliceRequest, projectName: "Changed" }),
      causedByPostgres("22023"),
    );
    await assert.rejects(
      tenancy.bootstrap(staff, makeRequest()),
      causedByPostgres("42501"),
    );
    await assert.rejects(
      tenancy.bootstrap(disabled, makeRequest()),
      causedByPostgres("42501"),
    );
    await assert.rejects(
      runtime.query(
        "SELECT * FROM sepherix.bootstrap_tenant($1, 'No user', 'Draft')",
        [randomUUID()],
      ),
      { code: "42501" },
    );
    await assert.rejects(
      migration.query(
        "INSERT INTO sepherix.tenant_memberships (tenant_id, user_id, role) VALUES ($1, $2, 'owner')",
        [a.tenantId, retryUser],
      ),
      { code: "23505" },
    );
    await assert.rejects(
      migration.query(
        "UPDATE sepherix.tenant_bootstraps SET project_id = $1 WHERE user_id = $2",
        [b.projectId, alice],
      ),
      { code: "23503" },
    );

    const failed = { ...makeRequest(), projectName: "" };
    await assert.rejects(
      tenancy.bootstrap(retryUser, failed),
      causedByPostgres("23514"),
    );
    assert.equal(
      (
        await migration.query("SELECT FROM sepherix.tenants WHERE name = $1", [
          failed.tenantName,
        ])
      ).rowCount,
      0,
    );
    assert.equal(
      (
        await migration.query(
          "SELECT FROM sepherix.tenant_memberships WHERE user_id = $1",
          [retryUser],
        )
      ).rowCount,
      0,
    );
    assert.equal(
      (
        await migration.query(
          "SELECT FROM sepherix.tenant_bootstraps WHERE user_id = $1",
          [retryUser],
        )
      ).rowCount,
      0,
    );
    const retried = await tenancy.bootstrap(retryUser, {
      ...failed,
      projectName: "Valid draft",
    });
    assert.equal(
      (
        await tenancy.readOwnedProject(
          retryUser,
          retried.tenantId,
          retried.projectId,
        )
      ).status,
      "draft",
    );

    const differentKeys = await Promise.allSettled([
      parallelTenancy.bootstrap(raceUser, makeRequest()),
      parallelTenancy.bootstrap(raceUser, makeRequest()),
    ]);
    assert.deepEqual(differentKeys.map((result) => result.status).sort(), [
      "fulfilled",
      "rejected",
    ]);
    assert.equal(
      (
        await migration.query(
          "SELECT FROM sepherix.tenant_memberships WHERE user_id = $1",
          [raceUser],
        )
      ).rowCount,
      1,
    );
  });

  const owner = { kind: "console", userId: alice } as const;
  const employee = { kind: "console", userId: staff } as const;
  const platformActor = { kind: "platform", userId: staff } as const;

  const staffSession = randomBytes(32).toString("hex");
  const ownerSession = randomBytes(32).toString("hex");
  await migration.query(
    "INSERT INTO sepherix.console_sessions (digest, user_id, expires_at) VALUES ($1, $2, now() + interval '1 hour'), ($3, $4, now() + interval '1 hour')",
    [staffSession, staff, ownerSession, alice],
  );
  function assignment(
    service: typeof tenancy,
    actor: typeof owner,
    scope: { tenantId: string; projectId: string },
    subjectId: string,
    assign: boolean,
    correlation: string,
  ) {
    return service
      .manageStaff(
        actor.userId === alice ? ownerSession : staffSession,
        scope.tenantId,
        {
          operation: assign ? "assign" : "unassign",
          subjectId,
          projectId: scope.projectId,
        },
        correlation,
      )
      .then(Boolean);
  }

  await t.test("staff scope, stale assignments and atomic audit", async () => {
    const read = (projectId: string) =>
      tenancy.readProject(employee, a.tenantId, projectId);
    const denied = { message: "not_found" };
    const correlation = randomUUID();
    const scope = { tenantId: a.tenantId, projectId: a.projectId };
    assert.equal(
      await assignment(tenancy, employee, scope, staff, true, correlation),
      false,
    );
    assert.equal(
      await assignment(tenancy, owner, b, staff, true, correlation),
      false,
    );
    assert.equal(
      await assignment(
        tenancy,
        owner,
        { ...scope, projectId: b.projectId },
        staff,
        true,
        correlation,
      ),
      false,
    );
    await assert.rejects(read(a.projectId), denied);

    await Promise.all([
      assignment(tenancy, owner, scope, staff, true, correlation),
      assignment(parallelTenancy, owner, scope, staff, true, correlation),
    ]).then((results) => assert.deepEqual(results, [true, true]));
    assert.equal((await read(a.projectId)).id, a.projectId);
    await assert.rejects(read(extra), denied);
    await assert.rejects(read(b.projectId), denied);
    await assert.rejects(
      tenancy.readOwnedProject(staff, a.tenantId, a.projectId),
      { message: "forbidden" },
    );
    const scoped = await runtime.connect();
    try {
      await scoped.query("BEGIN");
      await scoped.query(
        "SELECT set_config('sepherix.user_id', $1, true), set_config('sepherix.role', 'owner', true)",
        [staff],
      );
      assert.equal(
        (await scoped.query("SELECT FROM sepherix.projects")).rowCount,
        0,
      );
      await scoped.query(
        "SELECT set_config('sepherix.tenant_id', $1, true), set_config('sepherix.project_id', $2, true)",
        [a.tenantId, a.projectId],
      );
      assert.deepEqual(
        (await scoped.query("SELECT id FROM sepherix.projects")).rows,
        [{ id: a.projectId }],
      );
    } finally {
      await scoped.query("ROLLBACK");
      scoped.release();
    }
    assert.equal(
      (await runtime.query("SELECT FROM sepherix.projects")).rowCount,
      0,
    );

    const revoker = await migration.connect();
    try {
      await revoker.query("BEGIN");
      const disable = () =>
        revoker.query(
          "UPDATE sepherix.tenant_memberships SET status = 'disabled' WHERE tenant_id = $1 AND user_id = $2",
          [a.tenantId, staff],
        );
      await assert.rejects(disable(), { code: "23502" });
      await revoker.query("ROLLBACK");
      assert.equal((await read(a.projectId)).id, a.projectId);

      await revoker.query("BEGIN");
      await revoker.query(
        "SELECT set_config('sepherix.audit_actor_id', $1, true), set_config('sepherix.audit_correlation_id', $2, true)",
        [alice, correlation],
      );
      await disable();
      assert.equal((await read(a.projectId)).id, a.projectId);
      const concurrentAssign = assignment(
        parallelTenancy,
        owner,
        scope,
        staff,
        true,
        correlation,
      );
      const blocked = (async () => {
        for (let attempt = 0; attempt < 30; attempt++) {
          const { rows } = await revoker.query<{ waiting: boolean }>(`
            SELECT EXISTS (
              SELECT FROM pg_stat_activity
              WHERE pg_backend_pid() = ANY(pg_blocking_pids(pid))
            ) AS waiting
          `);
          if (rows[0]?.waiting) return true;
          await delay(10);
        }
        return false;
      })();
      const waited = await blocked;
      await revoker.query("COMMIT");
      assert.equal(await concurrentAssign, false);
      assert.equal(waited, true, "assignment waited for the membership update");
    } finally {
      await revoker.query("ROLLBACK");
      revoker.release();
    }
    await assert.rejects(read(a.projectId), denied);
    await migration.query(
      "UPDATE sepherix.tenant_memberships SET status = 'active' WHERE tenant_id = $1 AND user_id = $2",
      [a.tenantId, staff],
    );
    await assert.rejects(read(a.projectId), denied);
    const events = await migration.query(
      "SELECT action FROM sepherix.rbac_audit_events WHERE correlation_id = $1 ORDER BY action",
      [correlation],
    );
    assert.deepEqual(events.rows, [
      { action: "staff_assigned" },
      { action: "staff_revoked" },
    ]);
    assert.equal(
      await assignment(tenancy, owner, scope, staff, true, randomUUID()),
      true,
    );
    assert.equal((await read(a.projectId)).id, a.projectId);
    assert.equal(
      await assignment(tenancy, owner, scope, staff, false, randomUUID()),
      true,
    );
    await assert.rejects(read(a.projectId), denied);
  });

  await t.test(
    "staff grant must match the membership tenant and account",
    async () => {
      const invitation = await tenancy.manageStaff(
        ownerSession,
        a.tenantId,
        {
          operation: "invite",
          subjectId: retryUser,
          inviteDigest: randomBytes(32).toString("hex"),
        },
        randomUUID(),
      );
      assert.ok(invitation);
      await assert.rejects(
        migration.query(
          `INSERT INTO sepherix.tenant_memberships
           (tenant_id, user_id, role, staff_grant_id)
         VALUES ($1, $2, 'staff', $3)`,
          [b.tenantId, retryUser, invitation],
        ),
        {
          code: "23503",
          constraint: "tenant_memberships_staff_grant_scope_fk",
        },
      );
      await assert.rejects(
        migration.query(
          `UPDATE sepherix.tenant_memberships SET staff_grant_id = $3
         WHERE tenant_id = $1 AND user_id = $2`,
          [a.tenantId, staff, invitation],
        ),
        {
          code: "23503",
          constraint: "tenant_memberships_staff_grant_scope_fk",
        },
      );
      const { rows } = await migration.query(
        `SELECT staff_grant_id FROM sepherix.tenant_memberships
       WHERE tenant_id = $1 AND user_id = $2`,
        [a.tenantId, staff],
      );
      assert.deepEqual(rows, [{ staff_grant_id: null }]);
    },
  );

  await t.test("invitation rollback, cancellation race and audit", async () => {
    const recipient = randomUUID();
    const recipientSession = randomBytes(32).toString("hex");
    const inviteDigest = randomBytes(32).toString("hex");
    const correlation = randomUUID();
    await migration.query("INSERT INTO sepherix.users (id) VALUES ($1)", [
      recipient,
    ]);
    await migration.query(
      "INSERT INTO sepherix.console_sessions (digest, user_id, expires_at) VALUES ($1, $2, now() + interval '1 hour')",
      [recipientSession, recipient],
    );
    const invite = await tenancy.manageStaff(
      ownerSession,
      a.tenantId,
      { operation: "invite", subjectId: recipient, inviteDigest },
      correlation,
    );
    assert.ok(invite);

    const client = await runtime.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query(
        "SELECT sepherix.manage_staff('accept', $1, $2, NULL, NULL, $3, $4) AS id",
        [recipientSession, a.tenantId, inviteDigest, correlation],
      );
      assert.deepEqual(result.rows, [{ id: recipient }]);
      await client.query("ROLLBACK");
      const state = await migration.query(
        "SELECT accepted_at, revoked_at FROM sepherix.staff_invitations WHERE id = $1",
        [invite],
      );
      assert.deepEqual(state.rows, [{ accepted_at: null, revoked_at: null }]);
      assert.equal(
        (
          await migration.query(
            "SELECT FROM sepherix.tenant_memberships WHERE tenant_id = $1 AND user_id = $2",
            [a.tenantId, recipient],
          )
        ).rowCount,
        0,
      );

      await client.query("BEGIN");
      const cancel = await client.query(
        "SELECT sepherix.manage_staff('cancel', $1, $2, $3, NULL, NULL, $4) AS id",
        [ownerSession, a.tenantId, invite, correlation],
      );
      assert.deepEqual(cancel.rows, [{ id: recipient }]);
      const accept = parallelTenancy.manageStaff(
        recipientSession,
        a.tenantId,
        { operation: "accept", inviteDigest },
        correlation,
      );
      let blocked = false;
      for (let attempt = 0; attempt < 30 && !blocked; attempt++) {
        const { rows } = await client.query<{ waiting: boolean }>(
          "SELECT EXISTS (SELECT FROM pg_stat_activity WHERE pg_backend_pid() = ANY(pg_blocking_pids(pid))) AS waiting",
        );
        blocked = rows[0]?.waiting === true;
        if (!blocked) await delay(10);
      }
      await client.query("COMMIT");
      assert.equal(await accept, null);
      assert.equal(blocked, true);
    } finally {
      await client.query("ROLLBACK");
      client.release();
    }
    const events = await migration.query(
      "SELECT action, actor_id, target_user_id FROM sepherix.rbac_audit_events WHERE correlation_id = $1 ORDER BY action",
      [correlation],
    );
    assert.deepEqual(events.rows, [
      {
        action: "staff_invitation_revoked",
        actor_id: alice,
        target_user_id: recipient,
      },
      { action: "staff_invited", actor_id: alice, target_user_id: recipient },
    ]);
  });

  await t.test(
    "platform grants stay separate from Console data and are revocable",
    async () => {
      const authorize = createPlatformAuthorization(platform);
      const permission = "platform:status-read";
      assert.equal(await authorize(platformActor, permission), false);
      const operator = await migration.connect();
      const reference = randomUUID();
      try {
        await operator.query("BEGIN");
        await operator.query(
          "SELECT set_config('sepherix.audit_actor_id', $1, true), set_config('sepherix.audit_correlation_id', $2, true)",
          [alice, reference],
        );
        await operator.query(
          "INSERT INTO sepherix.platform_role_grants (user_id, role, reference) VALUES ($1, 'platform_admin', $2)",
          [staff, reference],
        );
        await operator.query("COMMIT");
        assert.equal(await authorize(platformActor, permission), true);
        assert.equal(await authorize(platformActor, "project:read"), false);
        await assert.rejects(
          tenancy.readProject(employee, a.tenantId, a.projectId),
          { message: "not_found" },
        );
        for (const query of [
          "SELECT * FROM sepherix.projects",
          "SELECT * FROM sepherix.platform_role_grants",
          "SELECT * FROM sepherix.rbac_audit_events",
          "SET ROLE sepherix_runtime",
        ]) {
          await assert.rejects(platform.query(query), { code: "42501" });
        }
        assert.deepEqual(
          (
            await platform.query(
              "SELECT sepherix.has_platform_admin_grant() AS active",
            )
          ).rows,
          [{ active: false }],
        );
        await operator.query("BEGIN");
        await operator.query(
          "SELECT set_config('sepherix.audit_actor_id', $1, true), set_config('sepherix.audit_correlation_id', $2, true)",
          [alice, reference],
        );
        await operator.query(
          "UPDATE sepherix.platform_role_grants SET status = 'disabled' WHERE user_id = $1",
          [staff],
        );
        await operator.query("COMMIT");
        assert.equal(await authorize(platformActor, permission), false);
        const events = await migration.query(
          "SELECT action FROM sepherix.rbac_audit_events WHERE correlation_id = $1 ORDER BY action",
          [reference],
        );
        assert.deepEqual(events.rows, [
          { action: "platform_granted" },
          { action: "platform_revoked" },
        ]);
      } finally {
        await operator.query("ROLLBACK");
        operator.release();
      }
    },
  );
});
