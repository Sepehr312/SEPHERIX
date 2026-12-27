import assert from "node:assert/strict";
import {
  createHash,
  generateKeyPairSync,
  randomBytes,
  randomUUID,
  sign,
} from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import { createRequire } from "node:module";
import { Writable } from "node:stream";
import { runInNewContext } from "node:vm";
import {
  allowInsecureRequests,
  ClientSecretBasic,
  Configuration,
  customFetch,
  enableNonRepudiationChecks,
  type CustomFetch,
} from "openid-client";
import pg from "pg";
import { buildApp } from "../src/app.ts";
import { readAuthConfig } from "../src/auth-config.ts";
import { registerConsole } from "../src/console-routes.ts";
import { createForgeStorage } from "../src/db/forge.ts";
import { readConfig } from "../src/config.ts";
import { createConsoleAuthStore } from "../src/db/console-auth.ts";
import { createTenancy } from "../src/db/tenancy.ts";
import { createPreviewStorage } from "../src/db/preview.ts";
import { registerPreview } from "../src/preview.ts";
import { createRuntime } from "../src/runtime.ts";
import {
  initialCatalog,
  projectTypes,
  rendererRef,
  templateId,
  type ProjectType,
} from "../src/registry/catalog.ts";
import { rendererV2Ref } from "../src/registry/catalog.ts";
import {
  createVisualBuilderRegistry,
  rendererV3Ref,
} from "../src/registry/experimental.ts";
import { createRegistry } from "../src/registry/registry.ts";
import { createTelegramOidc } from "../src/telegram-oidc.ts";

const origin = "https://console.example.invalid";
const issuer = "https://oauth.telegram.org";
const clientId = "123456";
const clientSecret = "synthetic-client-secret";
const hash = (value: string) => createHash("sha256").update(value);
const catalogUrl = "/api/console/registry/catalog";

test("Console OIDC, sessions and tenant bootstrap on PostgreSQL", async (t) => {
  const browserTest = process.env.SEPHERIX_BROWSER_AUTH === "1";
  const browserOrigin = "http://127.0.0.1:5281";
  const { postgres } = readConfig(process.env);
  const migrationUrl = process.env.MIGRATION_DATABASE_URL;
  assert.ok(migrationUrl && postgres.database.startsWith("sepherix_test_"));
  const migrationTarget = new URL(migrationUrl);
  assert.equal(migrationTarget.pathname, "/" + postgres.database);
  assert.equal(migrationTarget.hostname, postgres.host);
  assert.equal(Number(migrationTarget.port || 5432), postgres.port);
  assert.equal(migrationTarget.username, "sepherix_migrator");
  const pool = new pg.Pool(postgres);
  const admin = new pg.Pool({ connectionString: migrationUrl });
  const records: string[] = [];
  const stream = new Writable({
    write(chunk: Buffer, _encoding, done) {
      records.push(chunk.toString("utf8"));
      done();
    },
  });
  const app = buildApp(async () => {}, { stream });
  let address: Promise<string> | undefined;
  const listen = () => (address ??= app.listen({ host: "127.0.0.1", port: 0 }));
  let dropDraftResponse = false;
  app.addHook("onSend", async (request, reply, payload) => {
    if (
      dropDraftResponse &&
      request.method === "PUT" &&
      request.routeOptions.url === "/api/console/projects/:projectId/draft" &&
      reply.statusCode === 200
    ) {
      dropDraftResponse = false;
      reply.hijack();
      reply.raw.destroy();
    }
    return payload;
  });
  t.after(async () => {
    await app.close();
    await Promise.all([pool.end(), admin.end()]);
  });
  const auth = readAuthConfig({
    NODE_ENV: "production",
    CONSOLE_ORIGIN: origin,
    TELEGRAM_CLIENT_ID: clientId,
    TELEGRAM_CLIENT_SECRET: clientSecret,
  });
  assert.ok(auth);
  assert.equal(auth.idleSeconds, 900);
  assert.equal(auth.absoluteSeconds, 43200);
  const { privateKey, publicKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
  });
  const wrongKey = generateKeyPairSync("rsa", {
    modulusLength: 2048,
  }).privateKey;
  const oidc = createTelegramOidc(clientId, clientSecret);
  type Code = {
    challenge: string;
    subject: string;
    claimOverrides: object;
    badSignature: boolean;
  };
  const codes = new Map<string, Code>();
  let exchanges = 0;
  let providerError: unknown;
  const providerFetch: CustomFetch = async (url, options) => {
    if (url === issuer + "/.well-known/jwks.json") {
      return Response.json({
        keys: [
          { ...publicKey.export({ format: "jwk" }), kid: "test", alg: "RS256" },
        ],
      });
    }
    try {
      assert.equal(url, issuer + "/token");
      assert.equal(options.method, "POST");
      const basic = new Headers(options.headers).get("authorization");
      assert.ok(basic && basic.startsWith("Basic "));
      assert.equal(
        decodeURIComponent(
          Buffer.from(basic.slice(6), "base64").toString("utf8"),
        ),
        clientId + ":" + clientSecret,
      );
      const body = new URLSearchParams(String(options.body));
      assert.equal(body.get("client_id"), clientId);
      const callbackOrigins = browserTest ? [origin, browserOrigin] : [origin];
      assert.ok(
        callbackOrigins.some(
          (candidate) =>
            body.get("redirect_uri") === candidate + "/auth/telegram/callback",
        ),
      );
      assert.equal(body.get("grant_type"), "authorization_code");
      const code = body.get("code") ?? "";
      const issue = codes.get(code);
      exchanges++;
      if (
        !issue ||
        issue.challenge !==
          hash(body.get("code_verifier") ?? "").digest("base64url")
      ) {
        return Response.json({ error: "invalid_grant" }, { status: 400 });
      }
      codes.delete(code);
      const now = Math.floor(Date.now() / 1000);
      const header = Buffer.from(
        JSON.stringify({ alg: "RS256", kid: "test" }),
      ).toString("base64url");
      const payload = Buffer.from(
        JSON.stringify({
          iss: issuer,
          aud: clientId,
          sub: issue.subject,
          iat: now,
          exp: now + 60,
          preferred_username: "same_name",
          phone_number: "synthetic",
          ...issue.claimOverrides,
        }),
      ).toString("base64url");
      const input = header + "." + payload;
      const signature = sign(
        "RSA-SHA256",
        Buffer.from(input),
        issue.badSignature ? wrongKey : privateKey,
      );
      return Response.json({
        access_token: "unused-test-token",
        token_type: "Bearer",
        id_token: input + "." + signature.toString("base64url"),
      });
    } catch (error) {
      providerError = error;
      throw error;
    }
  };
  oidc[customFetch] = providerFetch;
  const secondApi = buildApp(async () => {});
  const secondPool = new pg.Pool(postgres);
  t.after(async () => {
    await secondApi.close();
    await secondPool.end();
  });
  const stagedRegistry = createVisualBuilderRegistry();
  let previewRegistry = stagedRegistry;
  let previewRegistryFailure: Error | undefined;
  for (const api of [app, secondApi]) {
    const database = api === app ? pool : secondPool;
    api.register(async (scope) => {
      const sessions = createConsoleAuthStore(database);
      const tenancy = createTenancy(database);
      const forge = createForgeStorage(database, stagedRegistry);
      await registerConsole(scope, auth, oidc, sessions, tenancy, forge);
      registerPreview(
        scope,
        auth,
        createPreviewStorage(database),
        tenancy,
        forge,
        sessions.touch,
        {
          resolve(selection, options) {
            if (previewRegistryFailure) throw previewRegistryFailure;
            return previewRegistry.resolve(selection, options);
          },
        },
      );
    });
  }

  async function begin(
    subject: string,
    claimOverrides = {},
    badSignature = false,
    remoteAddress?: string,
  ) {
    const response = await app.inject({
      method: "POST",
      url: "/auth/telegram/start",
      remoteAddress,
      headers: { origin, "content-type": "text/plain" },
      payload: "",
    });
    assert.equal(response.statusCode, 303, response.body);
    assert.equal(response.headers["cache-control"], "no-store");
    const redirect = new URL(String(response.headers.location));
    assert.equal(redirect.origin + redirect.pathname, issuer + "/auth");
    assert.equal(redirect.searchParams.get("scope"), "openid");
    assert.equal(redirect.searchParams.get("response_type"), "code");
    assert.equal(redirect.searchParams.get("code_challenge_method"), "S256");
    assert.equal(
      redirect.searchParams.get("redirect_uri"),
      origin + "/auth/telegram/callback",
    );
    const state = redirect.searchParams.get("state");
    const challenge = redirect.searchParams.get("code_challenge");
    assert.ok(state && challenge);
    const code = randomUUID();
    codes.set(code, { subject, challenge, claimOverrides, badSignature });
    const callback =
      "/auth/telegram/callback?" + new URLSearchParams({ state, code });
    return {
      callback,
      browser: browserCookie(response, "login"),
      state,
      code,
      remoteAddress,
    };
  }

  type Flow = Awaited<ReturnType<typeof begin>>;
  function finish(flow: Flow, previous?: string) {
    return app.inject({
      url: flow.callback,
      remoteAddress: flow.remoteAddress,
      headers: {
        cookie: previous ? flow.browser + "; " + previous : flow.browser,
      },
    });
  }
  async function session(cookie: string) {
    const response = await app.inject({
      url: "/api/console/session",
      headers: { cookie },
    });
    assert.equal(response.statusCode, 200, response.body);
    return response.json<{ userId: string; csrfToken: string }>();
  }
  const alice = randomUUID();
  const bob = randomUUID();

  await t.test("Forge Draft HTTP contract on PostgreSQL", async () => {
    async function signInDraftActor() {
      const cookie = browserCookie(
        await finish(await begin(randomUUID(), {}, false, "192.0.2.71")),
        "session",
      );
      const { userId, csrfToken } = await session(cookie);
      return { userId, headers: { origin, cookie, "x-csrf-token": csrfToken } };
    }
    const owner = await signInDraftActor();
    const other = await signInDraftActor();
    const staff = await signInDraftActor();
    const tenancy = createTenancy(pool);
    const bootstrap = (userId: string) =>
      tenancy.bootstrap(userId, {
        requestId: randomUUID(),
        tenantName: "Draft fixture",
        projectName: "Draft fixture",
      });
    const first = await bootstrap(owner.userId);
    const foreign = await bootstrap(other.userId);
    await admin.query(
      "INSERT INTO sepherix.tenant_memberships (tenant_id, user_id, role) VALUES ($1, $2, 'staff')",
      [first.tenantId, staff.userId],
    );
    await admin.query(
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
    const path = (id: string) => `/api/console/projects/${id}/draft`;
    const selection = (type: ProjectType) => ({
      templateRef: { id: templateId(type), version: "1.0.0" },
      themeRef: { id: "store-default", version: "1.0.0" },
      rendererRef,
      moduleRefs: [{ id: type, version: "1.0.0" }],
    });
    const physical = { expectedRevision: 0, selection: selection("physical") };
    const get = (id: string, headers: Record<string, string> = owner.headers) =>
      app.inject({ url: path(id), headers });
    const put = (
      id: string,
      payload: object,
      headers: Record<string, string> = owner.headers,
    ) => app.inject({ method: "PUT", url: path(id), headers, payload });

    const issue = (
      id: string,
      revision = 1,
      headers = owner.headers,
      api = app,
      supportedModelVersions = [1],
    ) =>
      api.inject({
        method: "POST",
        url: `/api/console/projects/${id}/preview`,
        headers,
        payload: { revision, supportedModelVersions },
      });
    const read = (token: string, headers = owner.headers) =>
      app.inject({
        url: "/api/preview/model",
        headers: { ...headers, "x-preview-token": token },
      });
    assert.equal((await issue(first.projectId)).statusCode, 409);
    assert.equal(
      (await issue(first.projectId, 1, staff.headers)).statusCode,
      404,
    );
    assert.equal((await issue(foreign.projectId)).statusCode, 404);
    assert.equal(
      (
        await issue(first.projectId, 1, {
          ...owner.headers,
          origin: "https://other.invalid",
        })
      ).statusCode,
      403,
    );
    assert.equal(
      (
        await issue(first.projectId, 1, {
          ...owner.headers,
          "x-csrf-token": "",
        })
      ).statusCode,
      403,
    );
    const empty = { revision: 0, projectType: null, configuration: null };
    const legacy = await get(first.projectId);
    assert.equal(legacy.statusCode, 200);
    assert.equal(legacy.headers["cache-control"], "no-store");
    assert.deepEqual(legacy.json(), empty);
    assert.equal((await get(first.projectId, {})).statusCode, 401);
    const invalidId = await get("invalid-id");
    assert.equal(invalidId.statusCode, 422);
    assert.equal(invalidId.json().fieldPath, "/projectId");
    assert.equal(
      (await put(first.projectId, physical, { origin })).statusCode,
      401,
    );
    for (const headers of [
      { ...owner.headers, origin: "https://other.invalid" },
      { ...owner.headers, origin: "" },
      { ...owner.headers, "x-csrf-token": "" },
      { ...owner.headers, "x-csrf-token": other.headers["x-csrf-token"] },
      { ...owner.headers, "sec-fetch-site": "cross-site" },
    ]) {
      assert.equal(
        (await put(first.projectId, physical, headers)).statusCode,
        403,
      );
    }
    const missing = await get(randomUUID());
    assert.equal(missing.statusCode, 404);
    for (const [id, headers] of [
      [foreign.projectId, owner.headers],
      [first.projectId, other.headers],
      [first.projectId, staff.headers],
    ] as const) {
      const denied = await get(id, { ...headers, "x-role": "owner" });
      assert.equal(denied.statusCode, 404);
      assert.equal(denied.body, missing.body);
      const deniedWrite = await put(id, { tenantId: first.tenantId }, headers);
      assert.equal(deniedWrite.statusCode, 404);
      assert.equal(deniedWrite.body, missing.body);
    }

    for (const payload of [
      {},
      { ...physical, tenantId: first.tenantId, role: "owner" },
      { ...physical, expectedRevision: "0" },
      { ...physical, expectedRevision: -1 },
      { ...physical, expectedRevision: 2_147_483_648 },
      {
        ...physical,
        selection: {
          ...physical.selection,
          themeRef: { id: "unavailable", version: "1.0.0" },
        },
      },
      {
        ...physical,
        selection: {
          ...physical.selection,
          settings: { template: { logoAssetId: randomUUID() } },
        },
      },
      {
        ...physical,
        selection: {
          ...physical.selection,
          settings: { theme: { unknown: true } },
        },
      },
    ]) {
      const invalid = await put(first.projectId, payload);
      assert.equal(invalid.statusCode, 422, invalid.body);
      assert.equal(invalid.headers["cache-control"], "no-store");
      assert.equal(typeof invalid.json().correlationId, "string");
    }

    const storefrontIds = new Map<ProjectType, string>();
    for (const type of projectTypes) {
      const id = type === "physical" ? first.projectId : randomUUID();
      storefrontIds.set(type, id);
      if (id !== first.projectId) {
        await admin.query(
          "INSERT INTO sepherix.projects (id, tenant_id, name) VALUES ($1, $2, 'Draft fixture')",
          [id, first.tenantId],
        );
      }
      const choice = selection(type);
      const mixed = await put(id, {
        expectedRevision: 0,
        selection: {
          ...choice,
          moduleRefs: [
            ...choice.moduleRefs,
            ...selection(type === "physical" ? "digital" : "physical")
              .moduleRefs,
          ],
        },
      });
      assert.equal(mixed.statusCode, 422, mixed.body);
      assert.deepEqual((await get(id)).json(), empty);
      const save = () => put(id, { expectedRevision: 0, selection: choice });
      const results = await Promise.all([save(), save()]);
      assert.deepEqual(
        results.map((response) => response.statusCode).sort(),
        [200, 409],
      );
      const saved = results.find((response) => response.statusCode === 200);
      const conflict = results.find((response) => response.statusCode === 409);
      assert.equal(conflict?.json().code, "DRAFT_REVISION_CONFLICT");
      assert.ok(saved);
      assert.equal(saved.headers["cache-control"], "no-store");
      assert.equal(saved.json().revision, 1);
      assert.equal(saved.json().projectType, type);
      const issued = await issue(id);
      assert.equal(issued.statusCode, 201, issued.body);
      assert.equal(issued.headers["cache-control"], "private, no-store");
      const previewToken: string = issued.json().previewToken;
      const response = await read(previewToken);
      assert.equal(response.statusCode, 200, response.body);
      assert.equal(response.headers["cache-control"], "private, no-store");
      assert.equal(response.json().projectType, type);
      assert.equal(response.json().revision, 1);
      assert.equal(
        response.json().storefront.displayName,
        saved.json().configuration.settings.template.displayName,
      );
      assert.equal((await read(previewToken, other.headers)).statusCode, 404);
      assert.equal(
        (
          await read(previewToken, {
            ...owner.headers,
            origin: "https://other.invalid",
          })
        ).statusCode,
        403,
      );
      assert.equal(
        (await issue(id, 1, owner.headers, app, [3])).json().code,
        "MODEL_VERSION_UNSUPPORTED",
      );
      assert.equal((await issue(id, 99)).statusCode, 404);
      assert.ok(records.every((line) => !line.includes(previewToken)));
      assert.deepEqual(Object.keys(saved.json()).sort(), [
        "configuration",
        "projectType",
        "revision",
      ]);
      assert.deepEqual((await get(id)).json(), saved.json());
      assert.equal(
        (
          await put(id, {
            expectedRevision: 1,
            selection: selection(type === "physical" ? "digital" : "physical"),
          })
        ).statusCode,
        422,
      );
      assert.deepEqual((await get(id)).json(), saved.json());
    }
    assert.deepEqual(
      (await get(foreign.projectId, other.headers)).json(),
      empty,
    );

    const address = await listen();
    const update = {
      expectedRevision: 1,
      selection: {
        ...physical.selection,
        settings: { template: { displayName: "Recovered draft" } },
      },
    };
    dropDraftResponse = true;
    await assert.rejects(
      fetch(address + path(first.projectId), {
        method: "PUT",
        headers: { ...owner.headers, "content-type": "application/json" },
        body: JSON.stringify(update),
      }),
      { message: "fetch failed" },
    );
    assert.equal(dropDraftResponse, false);
    assert.equal((await put(first.projectId, update)).statusCode, 409);
    const recovered = (await get(first.projectId)).json();
    assert.equal(recovered.revision, 2);
    assert.equal(
      recovered.configuration.settings.template.displayName,
      "Recovered draft",
    );
    const history = await admin.query<{
      revision: number;
      display_name: string;
    }>(
      `SELECT revision, configuration #>> '{settings,template,displayName}' AS display_name
       FROM sepherix.forge_draft_revisions WHERE project_id = $1 ORDER BY revision`,
      [first.projectId],
    );
    assert.deepEqual(
      history.rows.map(({ revision }) => revision),
      [1, 2],
    );
    assert.notEqual(history.rows[0]?.display_name, "Recovered draft");
    assert.equal(history.rows[1]?.display_name, "Recovered draft");
    const historical = await issue(first.projectId);
    assert.equal(historical.statusCode, 201, historical.body);
    const historicalToken: string = historical.json().previewToken;
    const historicalModel = await read(historicalToken);
    assert.equal(historicalModel.statusCode, 200, historicalModel.body);
    assert.equal(
      historicalModel.json().storefront.displayName,
      history.rows[0]?.display_name,
    );
    const setPhysicalRelease = (availability: "blocked" | "retired") => {
      const entries = initialCatalog();
      const release = entries.find(
        ({ manifest }) =>
          manifest.kind === "module" && manifest.id === "physical",
      );
      assert.ok(release);
      release.availability = availability;
      previewRegistry = createRegistry(entries);
    };
    const cacheControl = "private, no-store";
    setPhysicalRelease("blocked");
    for (const response of [
      await read(historicalToken),
      await issue(first.projectId),
    ]) {
      assert.equal(response.statusCode, 422);
      assert.equal(response.json().code, "VERSION_BLOCKED");
      assert.equal(response.headers["cache-control"], cacheControl);
    }
    setPhysicalRelease("retired");
    const retiredModel = await read(historicalToken);
    assert.equal(retiredModel.statusCode, 200);
    assert.deepEqual(retiredModel.json(), historicalModel.json());

    // A shared loopback proxy normally caches successful and cacheable error
    // responses by URL, deliberately ignoring cookies for its cache key.
    const cache = new Map<
      string,
      { status: number; body: string; control: string }
    >();
    const forwarded: string[] = [];
    const proxy = createServer(async (request, response) => {
      const url = request.url ?? "/";
      try {
        let result = cache.get(url);
        if (!result) {
          forwarded.push(url);
          const originResponse = await fetch(address + url, {
            headers: {
              cookie: request.headers.cookie ?? "",
              "x-preview-token": String(
                request.headers["x-preview-token"] ?? "",
              ),
            },
          });
          result = {
            status: originResponse.status,
            body: await originResponse.text(),
            control: originResponse.headers.get("cache-control") ?? "",
          };
          if (
            [200, 404].includes(result.status) &&
            !result.control
              .split(",")
              .some((directive) =>
                ["private", "no-store"].includes(
                  directive.trim().toLowerCase(),
                ),
              )
          )
            cache.set(url, result);
        }
        response
          .writeHead(result.status, {
            "Content-Type": "application/json",
            "Cache-Control": result.control,
          })
          .end(result.body);
      } catch {
        response.writeHead(502).end();
      }
    });
    try {
      proxy.listen(0, "127.0.0.1");
      await once(proxy, "listening");
      const bound = proxy.address();
      assert.ok(bound && typeof bound !== "string");
      const proxyOrigin = "http://127.0.0.1:" + bound.port;
      const modelUrl = "/api/preview/model";
      for (let index = 0; index < 2; index++) {
        const response = await fetch(proxyOrigin + "/health/live");
        assert.equal(response.status, 200);
        await response.text();
      }
      assert.equal(forwarded.filter((url) => url === "/health/live").length, 1);
      const credentials = { "x-preview-token": historicalToken };
      for (const [cookie, status] of [
        [owner.headers.cookie, 200],
        [other.headers.cookie, 404],
        [owner.headers.cookie, 200],
      ] as const) {
        const response = await fetch(proxyOrigin + modelUrl, {
          headers: { ...credentials, cookie },
        });
        assert.equal(response.status, status);
        assert.equal(response.headers.get("cache-control"), cacheControl);
        const body = await response.text();
        assert.equal(body.includes(historicalToken), false);
        if (status === 404)
          assert.equal(JSON.parse(body).code, "PREVIEW_NOT_FOUND");
        else assert.deepEqual(JSON.parse(body), historicalModel.json());
      }
      assert.equal(forwarded.filter((url) => url === modelUrl).length, 3);
      assert.equal(cache.has(modelUrl), false);
      for (const secret of [
        historicalToken,
        owner.headers.cookie.split("=")[1],
        owner.headers["x-csrf-token"],
      ]) {
        assert.ok(secret);
        assert.ok(forwarded.every((url) => !url.includes(secret)));
      }
    } finally {
      proxy.close();
      await once(proxy, "close");
    }

    const probe =
      historicalToken +
      "." +
      owner.headers.cookie +
      "." +
      owner.headers["x-csrf-token"];
    previewRegistryFailure = new Error(probe);
    try {
      const error = await read(historicalToken);
      assert.equal(error.statusCode, 503);
      assert.equal(error.json().code, "PREVIEW_UNAVAILABLE");
      assert.equal(error.headers["cache-control"], cacheControl);
      const query = await app.inject({
        url: "/api/preview/model?token=" + historicalToken,
        headers: owner.headers,
      });
      assert.equal(query.statusCode, 422);
      assert.equal(query.headers["cache-control"], cacheControl);
      for (const secret of [
        historicalToken,
        owner.headers.cookie.split("=")[1],
        owner.headers["x-csrf-token"],
      ]) {
        assert.ok(secret);
        assert.ok(!error.body.includes(secret) && !query.body.includes(secret));
        assert.ok(records.every((line) => !line.includes(secret)));
      }
    } finally {
      previewRegistryFailure = undefined;
      previewRegistry = stagedRegistry;
    }

    const storage = createPreviewStorage(pool);
    const actor = (user: typeof owner) => ({
      userId: user.userId,
      sessionDigest: hash(user.headers.cookie.split("=")[1] ?? "").digest(
        "hex",
      ),
    });
    const grantDigest = hash(historicalToken).digest("hex");
    assert.equal(
      (await pool.query("SELECT current_user")).rows[0]?.current_user,
      "sepherix_runtime",
    );
    await assert.rejects(
      pool.query("SELECT digest FROM sepherix.preview_grants"),
      { code: "42501" },
    );
    await assert.rejects(
      pool.query("INSERT INTO sepherix.preview_grants (digest) VALUES ($1)", [
        grantDigest,
      ]),
      { code: "42501" },
    );
    assert.ok(await storage.read(actor(owner), grantDigest, auth.idleSeconds));
    assert.equal(
      await storage.read(actor(other), grantDigest, auth.idleSeconds),
      undefined,
    );
    assert.equal(
      await storage.read(
        { ...actor(owner), userId: other.userId },
        grantDigest,
        auth.idleSeconds,
      ),
      undefined,
    );
    for (const user of [other, staff]) {
      const digest = randomBytes(32).toString("hex");
      assert.deepEqual(
        await storage.issue(actor(user), first, 1, 1, digest, auth.idleSeconds),
        {
          sessionValid: true,
          scopeValid: false,
          expiresAt: null,
        },
      );
      assert.equal(
        (
          await admin.query(
            "SELECT 1 FROM sepherix.preview_grants WHERE digest = $1",
            [digest],
          )
        ).rowCount,
        0,
      );
    }
    assert.deepEqual(
      await storage.issue(
        actor(owner),
        { ...first, tenantId: foreign.tenantId },
        1,
        1,
        randomBytes(32).toString("hex"),
        auth.idleSeconds,
      ),
      { sessionValid: true, scopeValid: false, expiresAt: null },
    );

    const issuer = await pool.connect();
    try {
      await issuer.query("BEGIN");
      const { rows } = await issuer.query(
        "SELECT * FROM sepherix.issue_preview_grant($1, $2, $3, $4, $5, $6, $7)",
        [
          actor(owner).sessionDigest,
          auth.idleSeconds,
          owner.userId,
          randomBytes(32).toString("hex"),
          first.tenantId,
          first.projectId,
          1,
        ],
      );
      assert.ok(rows[0]?.expires_at);
      // Revocation and ownership changes must wait for the issuance transaction.
      await assert.rejects(
        admin.query(
          "SELECT 1 FROM sepherix.console_sessions WHERE digest = $1 FOR UPDATE NOWAIT",
          [actor(owner).sessionDigest],
        ),
        { code: "55P03" },
      );
      await assert.rejects(
        admin.query(
          "SELECT 1 FROM sepherix.tenant_memberships WHERE tenant_id = $1 AND user_id = $2 FOR UPDATE NOWAIT",
          [first.tenantId, owner.userId],
        ),
        { code: "55P03" },
      );
    } finally {
      await issuer.query("ROLLBACK");
      issuer.release();
    }

    const currentDraft = (await get(first.projectId)).json();
    const attempts = await Promise.all(
      Array.from({ length: 6 }, (_, index) =>
        issue(
          first.projectId,
          1,
          owner.headers,
          index % 2 === 0 ? app : secondApi,
        ),
      ),
    );
    assert.equal(
      attempts.filter(({ statusCode }) => statusCode === 201).length,
      3,
    );
    assert.equal(
      attempts.filter(({ statusCode }) => statusCode === 429).length,
      3,
    );
    assert.deepEqual((await get(first.projectId)).json(), currentDraft);

    const sessionDigest = hash(owner.headers.cookie.split("=")[1] ?? "").digest(
      "hex",
    );
    const timestamp = async () =>
      (
        await admin.query(
          "SELECT last_seen_at FROM sepherix.console_sessions WHERE digest = $1",
          [sessionDigest],
        )
      ).rows[0]?.last_seen_at;
    const before = await timestamp();
    assert.ok(before);
    assert.equal((await read(historicalToken)).statusCode, 200);
    assert.deepEqual(await timestamp(), before);
    await admin.query(
      "UPDATE sepherix.preview_grants SET issued_at = now() - interval '6 minutes', expires_at = now() - interval '1 second' WHERE digest = $1",
      [hash(historicalToken).digest("hex")],
    );
    assert.equal((await read(historicalToken)).statusCode, 410);
    const renewed = await issue(first.projectId);
    assert.equal(renewed.statusCode, 201, renewed.body);
    const renewedToken: string = renewed.json().previewToken;
    const renewedModel = await read(renewedToken);
    assert.equal(renewedModel.statusCode, 200, renewedModel.body);
    assert.deepEqual(
      renewedModel.json().storefront,
      historicalModel.json().storefront,
    );

    // Seed existing grants just below each limit, then exercise the HTTP gate.
    async function seedGrants(
      number: number,
      asOwner: boolean,
      active: boolean,
    ) {
      const prefix = randomUUID();
      await admin.query(
        `INSERT INTO sepherix.preview_grants
          (digest, session_digest, user_id, tenant_id, project_id, revision,
           model_version, fixture_version, issued_at, expires_at)
        SELECT encode(sha256(convert_to($1 || n, 'UTF8')), 'hex'), $2, $3,
               $4, $5, 1, 1, 1, now() - interval '30 seconds',
               now() + make_interval(secs => $6)
        FROM generate_series(1, $7::integer) AS n`,
        [
          prefix,
          asOwner
            ? sessionDigest
            : hash(other.headers.cookie.split("=")[1] ?? "").digest("hex"),
          asOwner ? owner.userId : other.userId,
          first.tenantId,
          first.projectId,
          active ? 60 : -1,
          number,
        ],
      );
      return () =>
        admin.query(
          "DELETE FROM sepherix.preview_grants WHERE digest IN (SELECT encode(sha256(convert_to($1 || n, 'UTF8')), 'hex') FROM generate_series(1, $2::integer) AS n)",
          [prefix, number],
        );
    }
    await admin.query(
      "UPDATE sepherix.preview_grants SET issued_at = now() - interval '2 minutes', expires_at = now() - interval '1 second' WHERE session_digest = $1 AND digest <> $2",
      [sessionDigest, hash(renewedToken).digest("hex")],
    );
    for (const [count, asOwner, active] of [
      [10, true, false],
      [30, false, false],
      [20, false, true],
    ] as const) {
      const clear = await seedGrants(count, asOwner, active);
      try {
        assert.equal((await issue(first.projectId)).statusCode, 429);
      } finally {
        await clear();
      }
    }
    await admin.query(
      "UPDATE sepherix.preview_grants SET expires_at = now() - interval '70 seconds' WHERE digest = $1",
      [hash(historicalToken).digest("hex")],
    );
    await createPreviewStorage(pool).cleanup();
    assert.equal((await read(historicalToken)).statusCode, 404);
    assert.equal((await read(renewedToken)).statusCode, 200);
    await admin.query(
      "UPDATE sepherix.tenants SET status = 'disabled' WHERE id = $1",
      [first.tenantId],
    );
    try {
      assert.equal((await read(renewedToken)).statusCode, 404);
      assert.equal(
        await storage.read(
          actor(owner),
          hash(renewedToken).digest("hex"),
          auth.idleSeconds,
        ),
        undefined,
      );
      assert.deepEqual(
        await storage.issue(
          actor(owner),
          first,
          1,
          1,
          randomBytes(32).toString("hex"),
          auth.idleSeconds,
        ),
        { sessionValid: true, scopeValid: false, expiresAt: null },
      );
      assert.equal((await issue(first.projectId)).statusCode, 404);
    } finally {
      await admin.query(
        "UPDATE sepherix.tenants SET status = 'active' WHERE id = $1",
        [first.tenantId],
      );
    }
    for (const type of ["physical", "digital", "services"] as const) {
      const id = storefrontIds.get(type);
      assert.ok(id);
      const before = (await get(id)).json();
      const v2 = {
        ...selection(type),
        templateRef: { id: templateId(type), version: "1.1.0" },
        rendererRef: rendererV2Ref,
        themeRef: { id: "store-default", version: "2.0.0" },
        settings: {
          ...before.configuration.settings,
          theme: {
            ...before.configuration.settings.theme,
            glass: { enabled: true, intensity: 100 },
          },
        },
      };
      const upgrade = { expectedRevision: before.revision, selection: v2 };
      assert.equal(
        (await put(id, upgrade)).json().fieldPath,
        "/upgradeThemeSchema",
      );
      assert.equal(
        (await put(id, { ...upgrade, upgradeThemeSchema: true }, other.headers))
          .statusCode,
        404,
      );
      const saved = await put(id, { ...upgrade, upgradeThemeSchema: true });
      assert.equal(saved.statusCode, 200, saved.body);
      const revision = before.revision + 1;
      assert.equal(saved.json().revision, revision);
      assert.equal(
        (await put(id, { ...upgrade, upgradeThemeSchema: true })).statusCode,
        409,
      );
      assert.equal(
        (await issue(id, revision)).json().code,
        "MODEL_VERSION_UNSUPPORTED",
      );
      assert.equal(
        (
          await storage.issue(
            actor(owner),
            { tenantId: first.tenantId, projectId: id },
            revision,
            1,
            randomBytes(32).toString("hex"),
            auth.idleSeconds,
          )
        )?.scopeValid,
        false,
      );
      const issued = await issue(id, revision, owner.headers, app, [1, 2]);
      assert.equal(issued.statusCode, 201, issued.body);
      assert.equal(issued.json().modelVersion, 2);
      const token: string = issued.json().previewToken;
      const stored = await storage.read(
        actor(owner),
        hash(token).digest("hex"),
        auth.idleSeconds,
      );
      assert.equal(stored?.modelVersion, 2);
      assert.equal(stored?.revision, revision);
      const model = await read(token);
      assert.equal(model.statusCode, 200, model.body);
      assert.equal(model.json().modelVersion, 2);
      assert.equal(model.json().revision, revision);
      assert.equal(model.json().projectType, type);
      assert.equal(model.json().storefront.themeSchemaVersion, 2);
      assert.deepEqual(model.json().storefront.glass, {
        enabled: true,
        intensity: 100,
      });
      assert.equal((await read(token, other.headers)).statusCode, 404);
      const legacy = await issue(id, before.revision, owner.headers, app, [2]);
      assert.equal(legacy.statusCode, 201, legacy.body);
      const fallback = await read(legacy.json().previewToken);
      assert.equal(fallback.statusCode, 200, fallback.body);
      assert.equal(fallback.json().storefront.themeSchemaVersion, 1);
      assert.deepEqual(fallback.json().storefront.glass, {
        enabled: false,
        intensity: 0,
      });
      const v3 = {
        ...v2,
        templateRef: { id: templateId(type), version: "1.2.0" },
        rendererRef: rendererV3Ref,
        themeRef: { id: "store-default", version: "3.0.0" },
        settings: {
          ...v2.settings,
          theme: {
            sourcePreset: { id: "floating-glass", version: "1.0.0" },
            components: { card: { surface: "glass", glassIntensity: 85 } },
          },
        },
      };
      const upgradeV3 = { expectedRevision: revision, selection: v3 };
      assert.equal(
        (await put(id, upgradeV3)).json().fieldPath,
        "/upgradeThemeSchema",
      );
      const explicit = { ...upgradeV3, upgradeThemeSchema: true };
      assert.equal((await put(id, explicit, other.headers)).statusCode, 404);
      const savedV3 = await put(id, explicit);
      assert.equal(savedV3.statusCode, 200, savedV3.body);
      assert.equal((await put(id, explicit)).statusCode, 409);
      const revisionV3 = revision + 1;
      assert.equal(savedV3.json().revision, revisionV3);
      assert.equal(
        (await issue(id, revisionV3, owner.headers, app, [1, 2])).json().code,
        "MODEL_VERSION_UNSUPPORTED",
      );
      assert.equal(
        (await issue(id, revision, owner.headers, app, [3])).json().code,
        "MODEL_VERSION_UNSUPPORTED",
      );
      for (const [candidateRevision, version] of [
        [revisionV3, 2],
        [revision, 3],
      ] as const) {
        const rejected = await storage.issue(
          actor(owner),
          { tenantId: first.tenantId, projectId: id },
          candidateRevision,
          version,
          randomBytes(32).toString("hex"),
          auth.idleSeconds,
        );
        assert.equal(rejected?.scopeValid, false);
      }
      assert.equal(
        (await issue(id, revisionV3, other.headers, app, [3])).statusCode,
        404,
      );
      const grantV3 = await issue(
        id,
        revisionV3,
        owner.headers,
        app,
        [1, 2, 3],
      );
      assert.equal(grantV3.statusCode, 201, grantV3.body);
      assert.equal(grantV3.json().modelVersion, 3);
      const tokenV3 = grantV3.json().previewToken;
      const reset = await put(id, {
        expectedRevision: revisionV3,
        selection: { ...v3, settings: { ...v3.settings, theme: {} } },
      });
      assert.equal(reset.statusCode, 200, reset.body);
      assert.equal(
        reset.json().configuration.settings.theme.resolved.components.card
          .effectiveGlassIntensity,
        0,
      );
      const historicalV3 = await read(tokenV3);
      assert.equal(historicalV3.statusCode, 200, historicalV3.body);
      const historicTheme = historicalV3.json().storefront;
      assert.equal(historicalV3.json().revision, revisionV3);
      assert.equal(historicTheme.components.card.effectiveGlassIntensity, 85);
      assert.equal(historicTheme.navigationStatus, "ready");
      assert.deepEqual(
        historicTheme.navigation.map(
          ({ routeId }: { routeId: string }) => routeId,
        ),
        ["catalog", "categories", "cart"],
      );
      assert.equal((await read(tokenV3, other.headers)).statusCode, 404);
      assert.deepEqual(
        (await read(token)).json().storefront,
        model.json().storefront,
      );
    }
    assert.deepEqual(
      (await read(renewedToken)).json().storefront,
      historicalModel.json().storefront,
    );

    const logout = await app.inject({
      method: "POST",
      url: "/auth/logout",
      headers: owner.headers,
    });
    assert.equal(logout.statusCode, 204);
    const afterLogout = await read(renewedToken);
    assert.equal(afterLogout.statusCode, 401);
    assert.equal(afterLogout.headers["cache-control"], cacheControl);
    assert.deepEqual(
      await storage.issue(
        actor(owner),
        first,
        1,
        1,
        randomBytes(32).toString("hex"),
        auth.idleSeconds,
      ),
      { sessionValid: false, scopeValid: false, expiresAt: null },
    );
    assert.equal(
      await storage.read(
        actor(owner),
        hash(renewedToken).digest("hex"),
        auth.idleSeconds,
      ),
      undefined,
    );
    assert.equal((await get(first.projectId)).statusCode, 401);
    assert.equal((await put(first.projectId, update)).statusCode, 401);
  });

  await t.test(
    "login requires browser-bound state, unexpired challenge, PKCE and valid signed claims",
    async () => {
      assert.equal(
        (await app.inject({ method: "POST", url: "/auth/telegram/start" }))
          .statusCode,
        403,
      );
      const flow = await begin(alice);
      const startExchanges = exchanges;
      const cases = [
        { callback: flow.callback, browser: "" },
        { ...flow, callback: flow.callback + "&state=" + flow.state },
        {
          ...flow,
          callback: flow.callback.replace(
            flow.state,
            randomBytes(32).toString("base64url"),
          ),
        },
      ];
      for (const attempt of cases) {
        const result = await app.inject({
          url: attempt.callback,
          headers: { cookie: attempt.browser },
        });
        assert.equal(result.headers.location, "/console?login=failed");
      }
      assert.equal(exchanges, startExchanges);

      await admin.query(
        "UPDATE sepherix.console_login_challenges SET expires_at = now() WHERE state_digest = $1",
        [hash(flow.state).digest("hex")],
      );
      assert.equal(
        (await finish(flow)).headers.location,
        "/console?login=failed",
      );
      assert.equal(exchanges, startExchanges);

      const pkce = await begin(alice);
      const challenge = codes.get(pkce.code);
      assert.ok(challenge);
      challenge.challenge = "unexpected";
      assert.equal(
        (await finish(pkce)).headers.location,
        "/console?login=failed",
      );
      for (const overrides of [
        { iss: "https://unexpected.invalid" },
        { aud: "wrong-audience" },
        { exp: 1 },
        { sub: "" },
        { sub: undefined },
        { exp: undefined },
        { exp: Math.floor(Date.now() / 1000) - 1 },
        { iat: Math.floor(Date.now() / 1000) + 60 },
        { aud: [clientId, "another-client"] },
      ]) {
        assert.equal(
          (await finish(await begin(alice, overrides))).headers.location,
          "/console?login=failed",
        );
      }
      assert.equal(
        (await finish(await begin(alice, {}, true))).headers.location,
        "/console?login=failed",
      );
      assert.equal(providerError, undefined);
      const identities = await admin.query(
        "SELECT FROM sepherix.external_identities WHERE subject = $1",
        [alice],
      );
      assert.equal(identities.rowCount, 0);
    },
  );

  await t.test(
    "concurrent callbacks are single use and repeated login rotates the session",
    async () => {
      const [first, second] = await Promise.all([begin(alice), begin(alice)]);
      const results = await Promise.all([
        finish(first),
        finish(first),
        finish(second),
      ]);
      const accepted = results.filter(
        (result) => result.headers.location === "/console",
      );
      assert.equal(accepted.length, 2);
      const [firstResult, secondResult] = accepted;
      assert.ok(firstResult && secondResult);
      const firstCookie = browserCookie(firstResult, "session");
      const secondCookie = browserCookie(secondResult, "session");
      assert.notEqual(firstCookie, secondCookie);
      const actor = await session(firstCookie);
      assert.deepEqual((await session(secondCookie)).userId, actor.userId);
      const identities = await admin.query(
        "SELECT FROM sepherix.external_identities WHERE subject = $1",
        [alice],
      );
      assert.equal(identities.rowCount, 1);
      const rotated = browserCookie(
        await finish(
          await begin(alice, { preferred_username: "updated_name" }),
          firstCookie,
        ),
        "session",
      );
      assert.notEqual(rotated, firstCookie);
      assert.equal(
        (
          await app.inject({
            url: "/api/console/session",
            headers: { cookie: firstCookie },
          })
        ).statusCode,
        401,
      );
      assert.equal((await session(rotated)).userId, actor.userId);
    },
  );

  await t.test("CSRF, private scope, idempotency, and logout", async () => {
    const first = browserCookie(await finish(await begin(alice)), "session");
    const second = browserCookie(await finish(await begin(bob)), "session");
    const actor = await session(first);
    const other = await session(second);
    assert.notEqual(actor.userId, other.userId);
    const catalog = (headers: Record<string, string> = {}) =>
      app.inject({ url: catalogUrl, headers });
    assert.equal((await catalog()).statusCode, 401);
    assert.equal(
      (
        await catalog({
          cookie: "sepherix_buyer=fixture",
          "x-role": "platform_admin",
        })
      ).statusCode,
      401,
    );
    assert.equal(
      (await catalog({ cookie: first, "sec-fetch-site": "cross-site" }))
        .statusCode,
      403,
    );
    const beforeBootstrap = await catalog({ cookie: second });
    assert.equal(beforeBootstrap.statusCode, 200);
    assert.equal(beforeBootstrap.headers["cache-control"], "no-store");
    assert.match(
      beforeBootstrap.headers["content-type"] ?? "",
      /^application\/json/,
    );
    const publicOptions = beforeBootstrap.json<{
      templates: {
        projectType: string;
        options: { moduleRef: { id: string } }[];
      }[];
    }>();
    assert.deepEqual(Object.keys(publicOptions), ["templates"]);
    assert.deepEqual(
      publicOptions.templates.map(({ projectType, options }) => [
        projectType,
        options.map(({ moduleRef }) => moduleRef.id),
      ]),
      [
        ["physical", ["physical"]],
        ["digital", ["digital"]],
        ["services", ["services"]],
      ],
    );
    assert.doesNotMatch(
      beforeBootstrap.body,
      /"(?:settingsSchema|defaults|manifestSchemaVersion|rendererRange|coreRange|tenantId|projectId|userId|csrfToken)"/,
    );
    const headers = { origin, cookie: first, "x-csrf-token": actor.csrfToken };
    const payload = {
      requestId: randomUUID(),
      tenantName: "فروشگاه آزمایشی",
      projectName: "پروژه آزمایشی",
    };
    const submit = (headers: Record<string, string>, body = payload) =>
      app.inject({
        method: "POST",
        url: "/api/console/bootstrap",
        headers,
        payload: body,
      });
    assert.equal((await submit({ origin })).statusCode, 401);
    assert.equal((await submit({ origin, cookie: first })).statusCode, 403);
    assert.equal(
      (await submit({ ...headers, "x-csrf-token": other.csrfToken }))
        .statusCode,
      403,
    );
    assert.equal(
      (await submit({ ...headers, origin: "https://external.invalid" }))
        .statusCode,
      403,
    );
    const [left, right] = await Promise.all([submit(headers), submit(headers)]);
    assert.equal(left.statusCode, 200, left.body);
    assert.equal(right.statusCode, 200, right.body);
    const ids = left.json<{ tenantId: string; projectId: string }>();
    assert.deepEqual(right.json(), ids);
    const list = (cookie?: string) =>
      app.inject({
        url: "/api/console/projects",
        headers: cookie ? { cookie, "x-role": "owner" } : {},
      });
    const summary = { ...ids, name: payload.projectName };
    assert.equal((await list()).statusCode, 401);
    assert.deepEqual((await list(second)).json(), {
      projects: [],
      canCreateFirstProject: true,
    });
    const owned = await list(first);
    assert.equal(owned.headers["cache-control"], "no-store");
    assert.deepEqual(owned.json(), {
      projects: [{ ...summary, status: "draft" }],
      canCreateFirstProject: false,
    });
    const otherPayload = {
      requestId: randomUUID(),
      tenantName: "Isolated fixture tenant",
      projectName: "Isolated fixture project",
    };
    const otherBootstrap = await submit(
      { origin, cookie: second, "x-csrf-token": other.csrfToken },
      otherPayload,
    );
    assert.equal(otherBootstrap.statusCode, 200);
    assert.deepEqual((await list(second)).json(), {
      projects: [
        {
          ...otherBootstrap.json(),
          name: otherPayload.projectName,
          status: "draft",
        },
      ],
      canCreateFirstProject: false,
    });
    assert.deepEqual((await list(first)).json(), owned.json());
    const otherProject = otherBootstrap.json<{ projectId: string }>();
    const projectRows = async () =>
      (
        await admin.query(
          "SELECT to_jsonb(p) AS project FROM sepherix.projects AS p WHERE id = ANY($1::uuid[]) ORDER BY id",
          [[ids.projectId, otherProject.projectId]],
        )
      ).rows;
    const beforeCatalogRead = await projectRows();
    assert.equal(beforeCatalogRead.length, 2);
    for (const cookie of [first, second]) {
      const result = await app.inject({
        url: `${catalogUrl}?tenantId=${ids.tenantId}&projectId=${ids.projectId}`,
        headers: { cookie, "x-role": "owner" },
      });
      assert.equal(result.statusCode, 200);
      assert.deepEqual(result.json(), publicOptions);
    }
    assert.deepEqual(await projectRows(), beforeCatalogRead);
    const audit = await admin.query(
      "SELECT correlation_id FROM sepherix.rbac_audit_events WHERE tenant_id = $1 AND action = 'tenant_created'",
      [ids.tenantId],
    );
    assert.deepEqual(audit.rows, [{ correlation_id: payload.requestId }]);
    assert.equal(
      (await submit(headers, { ...payload, requestId: randomUUID() }))
        .statusCode,
      409,
    );
    assert.equal(
      (await submit(headers, { ...payload, projectName: "different payload" }))
        .statusCode,
      409,
    );
    const projectUrl = `/api/console/tenants/${ids.tenantId}/projects/${ids.projectId}`;
    const mine = await app.inject({
      url: projectUrl,
      headers: { cookie: first },
    });
    assert.equal(mine.statusCode, 200);
    assert.equal(mine.json().status, "draft");
    assert.equal((await app.inject({ url: projectUrl })).statusCode, 401);
    const outsideScope = await app.inject({
      url: projectUrl,
      headers: { cookie: second },
    });
    const missing = await app.inject({
      url: `/api/console/tenants/${ids.tenantId}/projects/${randomUUID()}`,
      headers: { cookie: second },
    });
    assert.equal(outsideScope.statusCode, 404);
    assert.equal(missing.statusCode, outsideScope.statusCode);
    assert.deepEqual(missing.json(), outsideScope.json());
    assert.equal(
      (
        await app.inject({
          url: projectUrl,
          headers: { cookie: first, "sec-fetch-site": "cross-site" },
        })
      ).statusCode,
      403,
    );
    const ownerCount = await admin.query(
      "SELECT FROM sepherix.projects WHERE tenant_id = $1",
      [ids.tenantId],
    );
    assert.equal(ownerCount.rowCount, 1);
    const staffLogin = await begin(randomUUID(), {}, false, "192.0.2.41");
    const staffCookie = browserCookie(await finish(staffLogin), "session");
    const staff = await session(staffCookie);
    assert.deepEqual(
      (await catalog({ cookie: staffCookie })).json(),
      publicOptions,
    );
    const staffUrl = `/api/console/tenants/${ids.tenantId}/staff`;
    const staffHeaders = {
      origin,
      cookie: staffCookie,
      "x-csrf-token": staff.csrfToken,
    };
    const change = (payload: object, actorHeaders = headers, url = staffUrl) =>
      app.inject({ method: "POST", url, headers: actorHeaders, payload });
    const invite = { operation: "invite", subjectId: staff.userId };
    assert.equal(
      (await change({ ...invite, subjectId: actor.userId })).statusCode,
      404,
    );
    assert.equal((await change(invite, staffHeaders)).statusCode, 404);
    assert.equal(
      (
        await change(
          invite,
          headers,
          `/api/console/tenants/${randomUUID()}/staff`,
        )
      ).statusCode,
      404,
    );

    async function issue() {
      const response = await change(invite);
      assert.equal(response.statusCode, 201);
      assert.equal(response.headers["cache-control"], "no-store");
      return response.json<{ invitationId: string; invitationToken: string }>();
    }

    const expired = await issue();
    await admin.query(
      "UPDATE sepherix.staff_invitations SET created_at = now() - interval '25 hours', expires_at = now() - interval '1 hour' WHERE id = $1",
      [expired.invitationId],
    );
    const accept = (invitationToken: string, actorHeaders = staffHeaders) =>
      change({ operation: "accept", invitationToken }, actorHeaders);
    assert.equal((await accept(expired.invitationToken)).statusCode, 404);

    const cancelled = await issue();
    assert.equal((await change(invite)).statusCode, 404);
    assert.equal(
      (await accept(cancelled.invitationToken, headers)).statusCode,
      404,
    );
    assert.equal(
      (await change({ operation: "cancel", subjectId: cancelled.invitationId }))
        .statusCode,
      204,
    );
    assert.equal((await accept(cancelled.invitationToken)).statusCode, 404);

    const live = await issue();
    const stored = await admin.query<{ digest: string; lifetime: number }>(
      "SELECT digest, extract(epoch FROM expires_at - created_at)::int AS lifetime FROM sepherix.staff_invitations WHERE id = $1",
      [live.invitationId],
    );
    assert.deepEqual(stored.rows, [
      { digest: hash(live.invitationToken).digest("hex"), lifetime: 86400 },
    ]);

    assert.deepEqual(
      (
        await Promise.all([
          accept(live.invitationToken),
          accept(live.invitationToken),
        ])
      )
        .map(({ statusCode }) => statusCode)
        .sort(),
      [204, 404],
    );
    assert.equal((await change(invite)).statusCode, 404);
    const staffRead = () =>
      app.inject({
        url: projectUrl,
        headers: {
          cookie: staffCookie,
          "x-role": "owner",
          "x-user-id": actor.userId,
        },
      });
    assert.equal((await staffRead()).statusCode, 404);
    assert.deepEqual((await list(staffCookie)).json(), {
      projects: [],
      canCreateFirstProject: false,
    });
    const assign = {
      operation: "assign",
      grantId: live.invitationId,
      subjectId: staff.userId,
      projectId: ids.projectId,
    };
    assert.equal((await change(assign, staffHeaders)).statusCode, 404);
    assert.equal((await change(assign)).statusCode, 204);
    assert.deepEqual((await list(staffCookie)).json(), {
      projects: [summary],
      canCreateFirstProject: false,
    });
    const assigned = await staffRead();
    assert.equal(assigned.statusCode, 200);
    assert.deepEqual(assigned.json(), {
      id: ids.projectId,
      name: payload.projectName,
      tenantId: ids.tenantId,
    });
    const ownerSessionToken = first.split("=")[1];
    assert.ok(ownerSessionToken);
    const ownerSessionDigest = hash(ownerSessionToken).digest("hex");
    const {
      rows: [originalSession],
    } = await admin.query<{ created_at: Date }>(
      "SELECT created_at FROM sepherix.console_sessions WHERE digest = $1",
      [ownerSessionDigest],
    );
    assert.ok(originalSession);
    await admin.query(
      "UPDATE sepherix.console_sessions SET created_at = now() - interval '6 minutes' WHERE digest = $1",
      [ownerSessionDigest],
    );
    assert.equal(
      (await change({ ...assign, operation: "unassign" })).statusCode,
      404,
    );
    assert.equal((await change(assign)).statusCode, 404);
    assert.equal((await staffRead()).statusCode, 200);
    await admin.query(
      "UPDATE sepherix.console_sessions SET created_at = $2 WHERE digest = $1",
      [ownerSessionDigest, originalSession.created_at],
    );
    assert.equal(
      (await change({ ...assign, operation: "unassign" })).statusCode,
      204,
    );
    assert.equal((await staffRead()).statusCode, 404);
    assert.equal((await change(assign)).statusCode, 204);
    assert.equal(
      (
        await change({
          operation: "revoke",
          subjectId: staff.userId,
          grantId: live.invitationId,
        })
      ).statusCode,
      204,
    );
    assert.equal((await change(assign)).statusCode, 404);
    assert.equal((await staffRead()).statusCode, 404);
    assert.deepEqual((await list(staffCookie)).json(), {
      projects: [],
      canCreateFirstProject: false,
    });
    const renewal = await issue();
    assert.equal((await accept(renewal.invitationToken)).statusCode, 204);
    assert.equal((await change(assign)).statusCode, 404);
    assert.equal((await staffRead()).statusCode, 404);
    assert.equal(
      (await change({ ...assign, grantId: renewal.invitationId })).statusCode,
      204,
    );
    assert.equal((await staffRead()).statusCode, 200);
    const staffEvents = await admin.query<{ action: string }>(
      "SELECT action FROM sepherix.rbac_audit_events WHERE tenant_id = $1 AND target_user_id = $2 ORDER BY action",
      [ids.tenantId, staff.userId],
    );
    assert.deepEqual(
      staffEvents.rows.map(({ action }) => action),
      [
        "staff_assigned",
        "staff_assigned",
        "staff_assigned",
        "staff_invitation_accepted",
        "staff_invitation_accepted",
        "staff_invitation_revoked",
        "staff_invited",
        "staff_invited",
        "staff_invited",
        "staff_invited",
        "staff_membership_revoked",
        "staff_revoked",
        "staff_revoked",
      ],
    );
    const capturedLogs = records.join("");
    for (const invitation of [expired, cancelled, live, renewal]) {
      assert.equal(capturedLogs.includes(invitation.invitationToken), false);
    }

    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/auth/logout",
          headers: { cookie: first },
        })
      ).statusCode,
      403,
    );
    const logout = await app.inject({
      method: "POST",
      url: "/auth/logout",
      headers,
    });
    assert.equal(logout.statusCode, 204);
    assert.equal((await list(first)).statusCode, 401);
    assert.equal((await catalog({ cookie: first })).statusCode, 401);
    assert.match(
      String(logout.headers["set-cookie"]),
      /Max-Age=0|Expires=Thu, 01 Jan 1970/i,
    );
    assert.equal(
      (await app.inject({ url: projectUrl, headers: { cookie: first } }))
        .statusCode,
      401,
    );
    assert.equal(
      (
        await app.inject({
          url: "/api/console/session",
          headers: { cookie: second },
        })
      ).statusCode,
      200,
    );
  });

  await t.test(
    "first project survives refresh, re-login and lost requests",
    async () => {
      const url = "/api/console/bootstrap";
      const subject = randomUUID();
      const loginFlow = (subject: string) =>
        begin(subject, {}, false, "192.0.2.10");
      const original = browserCookie(
        await finish(await loginFlow(subject)),
        "session",
      );
      const other = browserCookie(
        await finish(await loginFlow(randomUUID())),
        "session",
      );
      const actor = await session(original);
      const address = await listen();
      const script = await fetch(address + "/console.js");
      assert.equal(script.status, 200);
      const source = await script.text();
      const storage = new Map<string, string>();
      const submitted: string[] = [];
      const postStatuses: number[] = [];

      async function openConsole(
        cookie: string,
        disconnect?: "before" | "after",
      ) {
        const status = { textContent: "" };
        const login = { hidden: true };
        const logout = { hidden: true, addEventListener() {} };
        const fields = {
          tenantName: { value: "" },
          projectName: { value: "" },
        };
        let submit: (() => Promise<void>) | undefined;
        const button = { disabled: false };
        const form = {
          hidden: true,
          elements: { namedItem: (name: keyof typeof fields) => fields[name] },
          reset() {
            fields.tenantName.value = "";
            fields.projectName.value = "";
          },
          querySelector: () => button,
          addEventListener(
            _event: string,
            listener: (event: { preventDefault(): void }) => Promise<void>,
          ) {
            submit = () => listener({ preventDefault() {} });
          },
        };
        const elements = {
          "#status": status,
          "#login": login,
          "#logout": logout,
          "#bootstrap": form,
        };
        await runInNewContext(source, {
          document: {
            querySelector: (id: keyof typeof elements) => elements[id],
          },
          crypto: { randomUUID },
          sessionStorage: {
            getItem: (key: string) => storage.get(key) ?? null,
            setItem: (key: string, value: string) => storage.set(key, value),
            removeItem: (key: string) => storage.delete(key),
          },
          FormData: class {
            get(name: keyof typeof fields) {
              return fields[name].value;
            }
          },
          async fetch(
            path: string,
            options?: {
              method: "POST";
              headers: Record<string, string>;
              body: string;
            },
          ) {
            if (options) {
              submitted.push(options.body);
              if (disconnect === "before") throw new Error("request lost");
            }
            const response = await fetch(address + path, {
              method: options?.method ?? "GET",
              headers: { cookie, origin, ...options?.headers },
              body: options?.body,
            });
            if (options) postStatuses.push(response.status);
            if (options && disconnect === "after") {
              await response.body?.cancel();
              throw new Error("response lost");
            }
            return response;
          },
        });
        assert.ok(submit);
        return { form, fields, status, submit };
      }

      const read = (cookie: string) => app.inject({ url, headers: { cookie } });
      assert.equal((await app.inject(url)).statusCode, 401);
      assert.equal(
        (
          await app.inject({
            url,
            headers: { cookie: original, "sec-fetch-site": "cross-site" },
          })
        ).statusCode,
        403,
      );
      const page = await openConsole(original, "before");
      const stale = await openConsole(original);
      assert.equal(page.form.hidden, false);
      page.fields.tenantName.value = "Synthetic tenant";
      page.fields.projectName.value = "Synthetic recovery project";
      await page.submit();
      assert.deepEqual((await read(original)).json(), { project: null });
      assert.equal(storage.size, 1);
      const switched = await openConsole(other);
      assert.equal(switched.fields.projectName.value, "");
      assert.equal(switched.form.hidden, false);

      const retried = await openConsole(original, "after");
      assert.equal(
        retried.fields.projectName.value,
        "Synthetic recovery project",
      );
      await retried.submit();
      assert.equal(submitted.length, 2);
      assert.equal(submitted[0], submitted[1]);
      assert.deepEqual(postStatuses, [200]);
      assert.equal(retried.form.hidden, false);
      assert.equal(storage.size, 1);

      const refreshed = await openConsole(original);
      assert.equal(refreshed.form.hidden, true);
      assert.match(refreshed.status.textContent, /Synthetic recovery project/);
      assert.equal(storage.size, 0);
      stale.fields.tenantName.value = "Another synthetic tenant";
      stale.fields.projectName.value = "Another synthetic project";
      await stale.submit();
      assert.deepEqual(postStatuses, [200, 409]);
      assert.equal(stale.form.hidden, true);
      assert.match(stale.status.textContent, /Synthetic recovery project/);
      assert.equal(storage.size, 0);
      const { project } = (await read(original)).json<{
        project: { tenantId: string; projectId: string; name: string };
      }>();
      assert.equal(project.name, "Synthetic recovery project");
      assert.deepEqual((await read(other)).json(), { project: null });
      const logout = await app.inject({
        method: "POST",
        url: "/auth/logout",
        headers: { origin, cookie: original, "x-csrf-token": actor.csrfToken },
      });
      assert.equal(logout.statusCode, 204);
      assert.equal((await read(original)).statusCode, 401);
      const next = browserCookie(
        await finish(await loginFlow(subject)),
        "session",
      );
      assert.equal((await session(next)).userId, actor.userId);
      assert.deepEqual((await read(next)).json(), { project });
      assert.equal((await openConsole(next)).form.hidden, true);
      assert.equal(
        (
          await admin.query(
            "SELECT FROM sepherix.projects WHERE tenant_id = $1",
            [project.tenantId],
          )
        ).rowCount,
        1,
      );
      assert.deepEqual(
        (await pool.query("SELECT * FROM sepherix.first_owned_project()")).rows,
        [],
      );
      await admin.query(
        "UPDATE sepherix.tenant_memberships SET status = 'disabled' WHERE user_id = $1",
        [actor.userId],
      );
      assert.deepEqual((await read(next)).json(), { project: null });
    },
  );

  await t.test(
    "idle and absolute expiry, disabled accounts, and digest storage",
    async () => {
      for (const [created, seen, expiry] of [
        [1200, 901, 1200],
        [120, 60, -1],
      ]) {
        const cookie = browserCookie(await finish(await begin(bob)), "session");
        const raw = cookie.split("=")[1];
        assert.ok(raw);
        const digest = hash(raw).digest("hex");
        const db = await admin.query<{ seconds: number }>(
          "SELECT extract(epoch from expires_at - created_at)::int AS seconds FROM sepherix.console_sessions WHERE digest = $1",
          [digest],
        );
        assert.equal(db.rows[0]?.seconds, 43200);
        assert.equal(
          (
            await admin.query(
              "SELECT FROM sepherix.console_sessions WHERE digest = $1",
              [raw],
            )
          ).rowCount,
          0,
        );
        await admin.query(
          `UPDATE sepherix.console_sessions SET created_at=now()-make_interval(secs => $2),
         last_seen_at=now()-make_interval(secs => $3), expires_at=now()+make_interval(secs => $4)
         WHERE digest=$1`,
          [digest, created, seen, expiry],
        );
        assert.equal(
          (await app.inject({ url: catalogUrl, headers: { cookie } }))
            .statusCode,
          401,
        );
        assert.equal(
          (
            await app.inject({
              url: "/api/console/session",
              headers: { cookie },
            })
          ).statusCode,
          401,
        );
      }

      const cookie = browserCookie(await finish(await begin(bob)), "session");
      const actor = await session(cookie);
      await admin.query(
        "UPDATE sepherix.users SET status = 'disabled' WHERE id = $1",
        [actor.userId],
      );
      assert.equal(
        (await finish(await begin(bob))).headers.location,
        "/console?login=failed",
      );
      assert.equal(
        (await app.inject({ url: catalogUrl, headers: { cookie } })).statusCode,
        401,
      );
      assert.equal(
        (await app.inject({ url: "/api/console/session", headers: { cookie } }))
          .statusCode,
        401,
      );
      await admin.query(
        "UPDATE sepherix.users SET status = 'active' WHERE id = $1",
        [actor.userId],
      );
      assert.equal(
        (await app.inject({ url: "/api/console/session", headers: { cookie } }))
          .statusCode,
        401,
      );
      const unknownCookie =
        "__Host-sepherix_console=" + randomBytes(32).toString("base64url");
      assert.equal(
        (
          await app.inject({
            url: "/api/console/session",
            headers: { cookie: unknownCookie },
          })
        ).statusCode,
        401,
      );
    },
  );
  await t.test(
    "cancellation consumes the correct browser challenge and security events omit secrets",
    async () => {
      const flow = await begin(randomUUID());
      const other = await begin(randomUUID());
      const before = exchanges;
      const cancelUrl =
        "/auth/telegram/callback?" +
        new URLSearchParams({
          state: flow.state,
          error: "access_denied",
          error_description: "fixture-private-description",
        });
      const cancel = (cookie: string) =>
        app.inject({
          url: cancelUrl,
          headers: {
            cookie,
            "request-id": "fixture-untrusted-request-id",
          },
        });
      assert.equal(
        (await cancel(other.browser)).headers.location,
        "/console?login=failed",
      );
      const cancelled = await cancel(flow.browser);
      assert.equal(cancelled.headers.location, "/console?login=cancelled");
      assert.doesNotMatch(
        String(cancelled.headers["set-cookie"]),
        /__Host-sepherix_console=/,
      );
      assert.equal(
        (await finish(flow)).headers.location,
        "/console?login=failed",
      );
      assert.equal(exchanges, before);

      const login = await begin(randomUUID());
      const sessionCookie = browserCookie(await finish(login), "session");
      const actor = await session(sessionCookie);
      const logout = await app.inject({
        method: "POST",
        url: "/auth/logout",
        headers: {
          origin,
          cookie: sessionCookie,
          "x-csrf-token": actor.csrfToken,
        },
      });
      assert.equal(logout.statusCode, 204);
      const events = await admin.query(
        "SELECT event FROM sepherix.console_security_events WHERE user_id = $1 ORDER BY event",
        [actor.userId],
      );
      assert.deepEqual(events.rows, [
        { event: "session_issued" },
        { event: "session_revoked" },
      ]);
      const deactivated = await admin.query(
        `
      SELECT e.event FROM sepherix.console_security_events e
      JOIN sepherix.external_identities i ON i.user_id = e.user_id
      WHERE i.subject = $1 AND e.event = 'account_disabled'
    `,
        [bob],
      );
      assert.equal(deactivated.rowCount, 1);
      const logs = records.join("");
      for (const event of [
        "login_cancelled",
        "login_challenge_rejected",
        "login_token_rejected",
        "login_succeeded",
        "session_rejected",
        "csrf_rejected",
        "tenant_access_rejected",
        "session_logout",
      ]) {
        assert.ok(
          logs.includes('"event":"' + event + '"'),
          "missing event " + event,
        );
      }
      for (const secret of [
        clientSecret,
        login.state,
        login.code,
        login.browser.split("=")[1],
        sessionCookie.split("=")[1],
        actor.csrfToken,
        "fixture-private-description",
        "fixture-untrusted-request-id",
        "unused-test-token",
      ]) {
        assert.ok(secret);
        assert.equal(
          logs.includes(secret),
          false,
          "found a sensitive value in logs",
        );
      }
    },
  );
  if (browserTest) {
    await t.test(
      "React browser uses the actual Fastify session and PostgreSQL onboarding",
      async () => {
        const browserApp = buildApp(async () => {}, false);
        try {
          const subject = randomUUID();
          const { runBrowserAuth } = createRequire(import.meta.url)(
            "../../console/test/console-auth.browser.mjs",
          );
          await runBrowserAuth({
            origin: browserOrigin,
            async startApi(provider: string) {
              const browserOidc = new Configuration(
                {
                  issuer,
                  authorization_endpoint: provider,
                  token_endpoint: issuer + "/token",
                  jwks_uri: issuer + "/.well-known/jwks.json",
                },
                clientId,
                { id_token_signed_response_alg: "RS256" },
                ClientSecretBasic(clientSecret),
              );
              browserOidc[customFetch] = providerFetch;
              allowInsecureRequests(browserOidc);
              enableNonRepudiationChecks(browserOidc);
              await browserApp.register(async (scope) => {
                await registerConsole(
                  scope,
                  { ...auth, origin: browserOrigin, secure: false },
                  browserOidc,
                  createConsoleAuthStore(pool),
                  createTenancy(pool),
                  createForgeStorage(pool),
                );
              });
              let dropBootstrapResponse = true;
              let dropBrowserDraftResponse = true;
              browserApp.addHook("onSend", async (request, reply, payload) => {
                if (
                  dropBrowserDraftResponse &&
                  request.method === "PUT" &&
                  request.routeOptions.url ===
                    "/api/console/projects/:projectId/draft" &&
                  reply.statusCode === 200
                ) {
                  dropBrowserDraftResponse = false;
                  reply.hijack();
                  reply.raw.destroy();
                  return;
                }
                if (
                  dropBootstrapResponse &&
                  request.method === "POST" &&
                  request.routeOptions.url === "/api/console/bootstrap" &&
                  reply.statusCode === 200
                ) {
                  dropBootstrapResponse = false;
                  reply.hijack();
                  reply.raw.destroy();
                }
                return payload;
              });
              return browserApp.listen({ host: "127.0.0.1", port: 0 });
            },
            issue(challenge: string) {
              const code = randomUUID();
              codes.set(code, {
                subject,
                challenge,
                claimOverrides: {},
                badSignature: false,
              });
              return code;
            },
          });
          const result = await admin.query(
            "SELECT FROM sepherix.tenant_bootstraps b JOIN sepherix.external_identities i ON i.user_id = b.user_id WHERE i.subject = $1",
            [subject],
          );
          assert.equal(result.rowCount, 1);
        } finally {
          await browserApp.close();
        }
      },
    );
  }
  assert.equal(providerError, undefined);
});

function browserCookie(
  response: { headers: Record<string, unknown> },
  kind: "login" | "session",
) {
  const header = response.headers["set-cookie"];
  const name =
    kind === "login"
      ? "__Host-sepherix_console_login"
      : "__Host-sepherix_console";
  const values = Array.isArray(header) ? header : [header];
  const value = values.find(
    (item): item is string =>
      typeof item === "string" && item.startsWith(name + "="),
  );
  assert.ok(value, "Set-Cookie for " + kind + " missing");
  for (const flag of [
    /; Secure/i,
    /; HttpOnly/i,
    /; Path=\//i,
    /; SameSite=Lax/i,
  ])
    assert.match(value, flag);
  assert.doesNotMatch(value, /; Domain=/i);
  return value.split(";")[0] ?? "";
}

test("normal runtime registers the Console only with complete valid configuration", async (t) => {
  const localOrigin = "http://127.0.0.1:3000";
  const settings = {
    CONSOLE_ORIGIN: localOrigin,
    TELEGRAM_CLIENT_ID: clientId,
    TELEGRAM_CLIENT_SECRET: clientSecret,
    CONSOLE_IDLE_SECONDS: "1",
    CONSOLE_ABSOLUTE_SECONDS: "3",
  };
  assert.throws(
    () => readAuthConfig({ ...settings, NODE_ENV: "production" }),
    /HTTPS/,
  );
  assert.throws(
    () => readAuthConfig({ CONSOLE_ORIGIN: localOrigin }),
    /requires/,
  );
  assert.throws(
    () =>
      readAuthConfig({ ...settings, TELEGRAM_CLIENT_SECRET: "has whitespace" }),
    /requires/,
  );
  assert.throws(
    () =>
      readAuthConfig({
        ...settings,
        CONSOLE_ORIGIN: "https://console.example.invalid/callback",
      }),
    /origin/,
  );
  assert.throws(
    () => readAuthConfig({ ...settings, CONSOLE_IDLE_SECONDS: "0" }),
    /positive integer/,
  );
  assert.equal(readAuthConfig(settings)?.idleSeconds, 1);
  assert.equal(readAuthConfig(settings)?.absoluteSeconds, 3);
  const local = createRuntime(
    { ...process.env, ...settings, NODE_ENV: "test" },
    false,
  );
  const disabled = createRuntime({}, false);
  t.after(() => Promise.all([local.app.close(), disabled.app.close()]));
  assert.equal((await disabled.app.inject("/console")).statusCode, 404);
  assert.equal((await disabled.app.inject(catalogUrl)).statusCode, 404);
  const draftUrl = `/api/console/projects/${randomUUID()}/draft`;
  assert.equal((await disabled.app.inject(draftUrl)).statusCode, 404);
  assert.equal((await local.app.inject(draftUrl)).statusCode, 401);
  assert.equal(
    (await local.app.inject({ method: "HEAD", url: draftUrl })).statusCode,
    404,
  );
  const catalog = await local.app.inject(catalogUrl);
  assert.equal(catalog.statusCode, 401);
  assert.deepEqual(catalog.json(), { error: "unauthenticated" });
  assert.equal(
    (await local.app.inject({ method: "HEAD", url: catalogUrl })).statusCode,
    404,
  );
  const page = await local.app.inject("/console");
  assert.equal(page.statusCode, 200);
  assert.match(page.body, /dir="rtl"/);
  assert.match(page.body, /\/console\.js/);
  assert.match(
    String(page.headers["content-security-policy"]),
    /frame-ancestors 'none'/,
  );
  const script = await local.app.inject("/console.js");
  assert.equal(script.statusCode, 200);
  assert.match(script.body, /\/api\/console\/session/);
  const start = await local.app.inject({
    method: "POST",
    url: "/auth/telegram/start",
    headers: { origin: localOrigin, "content-type": "text/plain" },
    payload: "",
  });
  assert.equal(start.statusCode, 303);
  assert.match(String(start.headers["set-cookie"]), /^sepherix_console_login=/);
  assert.equal(
    (await local.app.inject("/api/console/session")).statusCode,
    401,
  );
});

test("rate limit is per route and socket IP, and each server has its own counter", async (t) => {
  const settings = {
    NODE_ENV: "production",
    CONSOLE_ORIGIN: origin,
    TELEGRAM_CLIENT_ID: clientId,
    TELEGRAM_CLIENT_SECRET: clientSecret,
  };
  const first = createRuntime(settings, false).app;
  const second = createRuntime(settings, false).app;
  t.after(() => Promise.all([first.close(), second.close()]));
  const callback = "/auth/telegram/callback";
  const socket = "192.0.2.10";
  for (let attempt = 0; attempt < 30; attempt++) {
    assert.equal(
      (await first.inject({ url: callback, remoteAddress: socket })).statusCode,
      303,
    );
  }
  const rejected = await first.inject({
    url: callback,
    remoteAddress: socket,
    headers: { "x-forwarded-for": "192.0.2.11" },
  });
  assert.equal(rejected.statusCode, 429);
  assert.deepEqual(rejected.json(), { error: "rate_limited" });
  assert.match(String(rejected.headers["retry-after"]), /^[1-9]\d?$/);
  assert.equal(rejected.headers["cache-control"], "no-store");
  assert.equal(
    (await first.inject({ url: callback, remoteAddress: "192.0.2.11" }))
      .statusCode,
    303,
  );
  assert.equal(
    (
      await first.inject({
        method: "POST",
        url: "/auth/telegram/start",
        remoteAddress: socket,
      })
    ).statusCode,
    403,
  );
  assert.equal(
    (await second.inject({ url: callback, remoteAddress: socket })).statusCode,
    303,
  );
});
