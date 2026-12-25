import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { readMigrationFiles } from "drizzle-orm/migrator";
import pg from "pg";
import { readConfig } from "../src/config.ts";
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
  t.after(() =>
    Promise.all([migration.end(), runtime.end(), concurrent.end()]),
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
      const tables = await migration.query(`
      SELECT relname, relrowsecurity, relforcerowsecurity, pg_get_userbyid(relowner) AS owner
      FROM pg_class WHERE relnamespace = 'sepherix'::regnamespace AND relkind = 'r'
      ORDER BY relname`);
      assert.equal(tables.rowCount, 9);
      for (const row of tables.rows) {
        const protectedTable = [
          "users",
          "tenants",
          "projects",
          "tenant_memberships",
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
          "membership_migration",
          "membership_self",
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
});
