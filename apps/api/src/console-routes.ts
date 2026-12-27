import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import cookie from "@fastify/cookie";
import rateLimit from "@fastify/rate-limit";
import type {
  FastifyError,
  FastifyInstance,
  FastifyReply,
  FastifyRequest,
} from "fastify";
import type { Configuration } from "openid-client";
import type { AuthConfig } from "./auth-config.ts";
import type { ConsoleAuthStore } from "./db/console-auth.ts";
import {
  DraftConflictError,
  maxDraftRevision,
  type createForgeStorage,
} from "./db/forge.ts";
import { createTenancy, TenantAccessError } from "./db/tenancy.ts";
import { consoleHtml, consoleScript } from "./console-page.ts";
import {
  consoleCatalogSchema,
  readConsoleCatalog,
} from "./registry/console-catalog.ts";
import {
  RegistryError,
  type ResolvedConfiguration,
} from "./registry/registry.ts";
import { beginTelegramLogin, verifyTelegramLogin } from "./telegram-oidc.ts";

const tokenPattern = /^[A-Za-z0-9_-]{43}$/;
const uuidPattern = "^[a-fA-F0-9]{8}(?:-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}$";
const uuid = new RegExp(uuidPattern);
const token = () => randomBytes(32).toString("base64url");
const digest = (secret: string) =>
  createHash("sha256").update(secret).digest("hex");
const csrfFor = (secret: string) => digest(`console-csrf:${secret}`);

function draftDto(
  snapshot: {
    revision: number;
    configuration: ResolvedConfiguration;
  } | null,
) {
  if (!snapshot) return { revision: 0, projectType: null, configuration: null };
  const {
    configSchemaVersion,
    projectType,
    templateRef,
    coreRef,
    rendererRef,
    moduleRefs,
    themeRef,
    settingsSchemaVersions,
    settings,
  } = snapshot.configuration;
  return {
    revision: snapshot.revision,
    projectType,
    configuration: {
      configSchemaVersion,
      templateRef,
      coreRef,
      rendererRef,
      moduleRefs,
      themeRef,
      settingsSchemaVersions,
      settings,
    },
  };
}
const nameSchema = {
  type: "string",
  minLength: 1,
  maxLength: 120,
  pattern: "^[^\\u0000]+$",
};

type SecurityEvent =
  | "login_origin_rejected"
  | "login_challenge_rejected"
  | "login_cancelled"
  | "login_response_rejected"
  | "login_token_rejected"
  | "login_account_rejected"
  | "login_succeeded"
  | "session_logout"
  | "session_rejected"
  | "request_origin_rejected"
  | "csrf_rejected"
  | "tenant_access_rejected"
  | "staff_access_rejected"
  | "login_rate_limited";

function logSecurity(
  request: FastifyRequest,
  event: SecurityEvent,
  userId?: string,
) {
  const fields = { event, userId };
  if (
    event === "login_cancelled" ||
    event === "login_succeeded" ||
    event === "session_logout"
  ) {
    request.log.info(fields, "Console security event");
    return;
  }
  request.log.warn(fields, "Console security event");
}

function hasCode(error: unknown, code: string): boolean {
  return (
    error instanceof Error &&
    (("code" in error && error.code === code) ||
      (error.cause instanceof Error &&
        "code" in error.cause &&
        error.cause.code === code))
  );
}

export async function registerConsole(
  app: FastifyInstance,
  config: AuthConfig,
  oidc: Configuration,
  store: ConsoleAuthStore,
  tenancy: ReturnType<typeof createTenancy>,
  forge: ReturnType<typeof createForgeStorage>,
) {
  await app.register(cookie, { hook: "onRequest" });
  await app.register(rateLimit, { global: false });
  const prefix = config.secure ? "__Host-" : "";
  const loginCookie = `${prefix}sepherix_console_login`;
  const sessionCookie = `${prefix}sepherix_console`;
  const cookieOptions = {
    httpOnly: true,
    secure: config.secure,
    sameSite: "lax",
    path: "/",
  } as const;
  const callbackPath = "/auth/telegram/callback";
  const redirectUri = `${config.origin}${callbackPath}`;
  const loginLimit = { rateLimit: { max: 30, timeWindow: "1 minute" } };

  app.addHook("onRequest", async (_request, reply) => {
    reply
      .header("Cache-Control", "no-store")
      .header("Referrer-Policy", "no-referrer")
      .header("X-Content-Type-Options", "nosniff")
      .header(
        "Content-Security-Policy",
        "default-src 'none'; script-src 'self'; connect-src 'self'; form-action 'self' https://oauth.telegram.org; frame-ancestors 'none'; base-uri 'none'",
      );
  });

  app.setErrorHandler<FastifyError>((error, request, reply) => {
    if (error.validation)
      return reply.code(400).send({ error: "invalid_request" });
    if (error.statusCode === 429) {
      logSecurity(request, "login_rate_limited");
      return reply.code(429).send({ error: "rate_limited" });
    }
    if (error.statusCode && error.statusCode >= 400 && error.statusCode < 500) {
      return reply.code(error.statusCode).send({ error: "invalid_request" });
    }
    request.log.error("Console request failed");
    return reply.code(500).send({ error: "server_error" });
  });

  app.get("/console", async (_request, reply) =>
    reply.type("text/html; charset=utf-8").send(consoleHtml),
  );
  app.get("/console.js", async (_request, reply) =>
    reply.type("text/javascript; charset=utf-8").send(consoleScript),
  );

  app.post(
    "/auth/telegram/start",
    { config: loginLimit },
    async (request, reply) => {
      if (request.headers.origin !== config.origin) {
        logSecurity(request, "login_origin_rejected");
        return reply.code(403).send({ error: "forbidden_origin" });
      }
      const state = token();
      const browser = token();
      const verifier = token();
      const url = await beginTelegramLogin(oidc, redirectUri, state, verifier);
      await store.createChallenge(digest(state), digest(browser), verifier);
      return reply
        .setCookie(loginCookie, browser, { ...cookieOptions, maxAge: 300 })
        .redirect(url.href, 303);
    },
  );

  app.get(
    callbackPath,
    { config: loginLimit, exposeHeadRoute: false },
    async (request, reply) => {
      const fail = (event: SecurityEvent) => {
        logSecurity(request, event);
        return reply.redirect("/console?login=failed", 303);
      };
      const callback = new URL(redirectUri);
      const queryStart = request.url.indexOf("?");
      if (queryStart < 0 || request.url.length > 8192)
        return fail("login_response_rejected");
      callback.search = request.url.slice(queryStart);
      const states = callback.searchParams.getAll("state");
      const [state] = states;
      const browser = request.cookies[loginCookie];
      if (
        states.length !== 1 ||
        !state ||
        !tokenPattern.test(state) ||
        !browser ||
        !tokenPattern.test(browser)
      )
        return fail("login_challenge_rejected");
      const verifier = await store.consumeChallenge(
        digest(state),
        digest(browser),
      );
      if (!verifier) return fail("login_challenge_rejected");
      reply.clearCookie(loginCookie, cookieOptions);
      const codes = callback.searchParams.getAll("code");
      const errors = callback.searchParams.getAll("error");
      if (
        codes.length === 0 &&
        errors.length === 1 &&
        errors[0] === "access_denied"
      ) {
        logSecurity(request, "login_cancelled");
        return reply.redirect("/console?login=cancelled", 303);
      }
      if (codes.length !== 1 || !codes[0] || callback.searchParams.has("error"))
        return fail("login_response_rejected");
      let identity;
      try {
        identity = await verifyTelegramLogin(oidc, callback, state, verifier);
      } catch {
        return fail("login_token_rejected");
      }
      const session = token();
      const previous = request.cookies[sessionCookie];
      const account = await store.issue(
        identity,
        digest(session),
        previous && tokenPattern.test(previous) ? digest(previous) : null,
        config.absoluteSeconds,
      );
      if (!account) return fail("login_account_rejected");
      logSecurity(request, "login_succeeded", account);
      return reply
        .setCookie(sessionCookie, session, {
          ...cookieOptions,
          maxAge: config.absoluteSeconds,
        })
        .redirect("/console", 303);
    },
  );

  async function principal(
    request: FastifyRequest,
    reply: FastifyReply,
    write = false,
  ) {
    if (
      (write && request.headers.origin !== config.origin) ||
      (request.headers["sec-fetch-site"] &&
        request.headers["sec-fetch-site"] !== "same-origin" &&
        request.headers["sec-fetch-site"] !== "none")
    ) {
      logSecurity(request, "request_origin_rejected");
      reply.code(403).send({ error: "forbidden_origin" });
      return;
    }
    const session = request.cookies[sessionCookie];
    if (!session || !tokenPattern.test(session)) {
      if (session) logSecurity(request, "session_rejected");
      reply.code(401).send({ error: "unauthenticated" });
      return;
    }
    const csrf = csrfFor(session);
    const provided = request.headers["x-csrf-token"];
    if (
      write &&
      (typeof provided !== "string" ||
        !/^[0-9a-f]{64}$/.test(provided) ||
        !timingSafeEqual(Buffer.from(provided), Buffer.from(csrf)))
    ) {
      logSecurity(request, "csrf_rejected");
      reply.code(403).send({ error: "invalid_csrf" });
      return;
    }
    const sessionDigest = digest(session);
    const userId = await store.touch(sessionDigest, config.idleSeconds);
    if (!userId) {
      logSecurity(request, "session_rejected");
      reply
        .clearCookie(sessionCookie, cookieOptions)
        .code(401)
        .send({ error: "unauthenticated" });
      return;
    }
    return { userId, sessionDigest, csrf };
  }

  app.get(
    "/api/console/session",
    { exposeHeadRoute: false },
    async (request, reply) => {
      const actor = await principal(request, reply);
      if (actor) return { userId: actor.userId, csrfToken: actor.csrf };
    },
  );

  app.get(
    "/api/console/bootstrap",
    { exposeHeadRoute: false },
    async (request, reply) => {
      const actor = await principal(request, reply);
      if (actor) {
        return { project: await tenancy.readFirstOwnedProject(actor.userId) };
      }
    },
  );

  app.get(
    "/api/console/registry/catalog",
    {
      exposeHeadRoute: false,
      schema: { response: { 200: consoleCatalogSchema } },
    },
    async (request, reply) => {
      // The global catalog requires a Console session, including before bootstrap.
      if (await principal(request, reply)) return readConsoleCatalog();
    },
  );

  app.get(
    "/api/console/projects",
    { exposeHeadRoute: false },
    async (request, reply) => {
      const actor = await principal(request, reply);
      if (actor) return tenancy.listProjects(actor.userId);
    },
  );

  app.route<{ Params: { projectId: string }; Body: unknown }>({
    method: ["GET", "PUT"],
    url: "/api/console/projects/:projectId/draft",
    exposeHeadRoute: false,
    bodyLimit: 32 * 1024,
    async handler(request, reply) {
      const write = request.method === "PUT";
      const session = await principal(request, reply, write);
      if (!session) return;
      const invalid = (code: string, fieldPath: string) =>
        reply.code(422).send({ code, fieldPath, correlationId: request.id });
      const { projectId } = request.params;
      if (!uuid.test(projectId))
        return invalid("INVALID_PROJECT_ID", "/projectId");
      const actor = { kind: "console" as const, userId: session.userId };
      try {
        const scope = await tenancy.resolveOwnedProjectScope(
          actor.userId,
          projectId,
        );
        if (!write) return draftDto(await forge.readDraft(actor, scope));

        const body = request.body;
        if (
          typeof body !== "object" ||
          body === null ||
          Array.isArray(body) ||
          !("expectedRevision" in body) ||
          !("selection" in body) ||
          Object.keys(body).some(
            (key) =>
              !["expectedRevision", "selection", "upgradeThemeSchema"].includes(
                key,
              ),
          ) ||
          ("upgradeThemeSchema" in body && body.upgradeThemeSchema !== true)
        ) {
          return invalid("INVALID_DRAFT_REQUEST", "/");
        }
        const { expectedRevision, selection } = body;
        if (
          typeof expectedRevision !== "number" ||
          !Number.isInteger(expectedRevision) ||
          expectedRevision < 0 ||
          expectedRevision > maxDraftRevision
        ) {
          return invalid("INVALID_REVISION", "/expectedRevision");
        }
        return draftDto(
          await forge.saveDraft(
            actor,
            scope,
            expectedRevision,
            selection,
            "upgradeThemeSchema" in body,
          ),
        );
      } catch (error) {
        if (error instanceof TenantAccessError)
          return reply.code(404).send({ error: "not_found" });
        if (error instanceof DraftConflictError)
          return reply.code(409).send({
            code: "DRAFT_REVISION_CONFLICT",
            correlationId: request.id,
          });
        if (error instanceof RegistryError)
          return invalid(error.code, error.path);
        throw error;
      }
    },
  });

  app.post("/auth/logout", async (request, reply) => {
    const actor = await principal(request, reply, true);
    if (!actor) return;
    await store.revoke(actor.sessionDigest);
    logSecurity(request, "session_logout", actor.userId);
    return reply.clearCookie(sessionCookie, cookieOptions).code(204).send();
  });

  app.post<{
    Body: { requestId: string; tenantName: string; projectName: string };
  }>(
    "/api/console/bootstrap",
    {
      schema: {
        body: {
          type: "object",
          required: ["requestId", "tenantName", "projectName"],
          additionalProperties: false,
          properties: {
            requestId: { type: "string", pattern: uuidPattern },
            tenantName: nameSchema,
            projectName: nameSchema,
          },
        },
      },
    },
    async (request, reply) => {
      const actor = await principal(request, reply, true);
      if (!actor) return;
      const { requestId } = request.body;
      const tenantName = request.body.tenantName.trim();
      const projectName = request.body.projectName.trim();
      if (!tenantName || !projectName)
        return reply.code(400).send({ error: "invalid_name" });
      try {
        return await tenancy.bootstrap(actor.userId, {
          requestId,
          tenantName,
          projectName,
        });
      } catch (error) {
        if (hasCode(error, "22023"))
          return reply.code(409).send({ error: "bootstrap_conflict" });
        if (hasCode(error, "42501")) {
          logSecurity(request, "tenant_access_rejected", actor.userId);
          return reply.code(403).send({ error: "forbidden" });
        }
        throw error;
      }
    },
  );

  type StaffPayload =
    | { operation: "invite"; subjectId: string }
    | { operation: "cancel"; subjectId: string }
    | { operation: "revoke"; subjectId: string; grantId?: string }
    | { operation: "accept"; invitationToken: string }
    | {
        operation: "assign" | "unassign";
        subjectId: string;
        projectId: string;
        grantId?: string;
      };
  const uuidSchema = { type: "string", pattern: uuidPattern };
  app.post<{ Params: { tenantId: string }; Body: StaffPayload }>(
    "/api/console/tenants/:tenantId/staff",
    {
      schema: {
        params: {
          type: "object",
          required: ["tenantId"],
          properties: { tenantId: uuidSchema },
        },
        body: {
          type: "object",
          additionalProperties: false,
          required: ["operation"],
          properties: {
            operation: { type: "string" },
            subjectId: uuidSchema,
            projectId: uuidSchema,
            grantId: uuidSchema,
            invitationToken: { type: "string", pattern: tokenPattern.source },
          },
          oneOf: [
            {
              properties: {
                operation: { enum: ["invite", "cancel"] },
              },
              required: ["subjectId"],
              maxProperties: 2,
            },
            {
              properties: { operation: { const: "revoke" } },
              required: ["subjectId"],
              not: {
                anyOf: [
                  { required: ["projectId"] },
                  { required: ["invitationToken"] },
                ],
              },
            },
            {
              properties: { operation: { const: "accept" } },
              required: ["invitationToken"],
              maxProperties: 2,
            },
            {
              properties: { operation: { enum: ["assign", "unassign"] } },
              required: ["subjectId", "projectId"],
              not: { required: ["invitationToken"] },
            },
          ],
        },
      },
    },
    async (request, reply) => {
      const actor = await principal(request, reply, true);
      if (!actor) return;
      const body = request.body;
      let invitationToken: string | undefined;
      let command: Parameters<typeof tenancy.manageStaff>[2];
      if (body.operation === "invite") {
        invitationToken = token();
        command = {
          operation: "invite",
          subjectId: body.subjectId,
          inviteDigest: digest(invitationToken),
        };
      } else if (body.operation === "accept") {
        command = {
          operation: "accept",
          inviteDigest: digest(body.invitationToken),
        };
      } else {
        command = body;
      }
      const id = await tenancy.manageStaff(
        actor.sessionDigest,
        request.params.tenantId,
        command,
        request.id,
      );
      if (!id) {
        logSecurity(request, "staff_access_rejected", actor.userId);
        return reply.code(404).send({ error: "not_found" });
      }
      if (invitationToken)
        return reply.code(201).send({ invitationId: id, invitationToken });
      return reply.code(204).send();
    },
  );

  app.get<{ Params: { tenantId: string; projectId: string } }>(
    "/api/console/tenants/:tenantId/projects/:projectId",
    {
      exposeHeadRoute: false,
      schema: {
        params: {
          type: "object",
          required: ["tenantId", "projectId"],
          properties: {
            tenantId: { type: "string", pattern: uuidPattern },
            projectId: { type: "string", pattern: uuidPattern },
          },
        },
      },
    },
    async (request, reply) => {
      const actor = await principal(request, reply);
      if (!actor) return;
      try {
        const { tenantId, projectId } = request.params;
        return await tenancy.readProject(
          { kind: "console", userId: actor.userId },
          tenantId,
          projectId,
        );
      } catch (error) {
        if (error instanceof TenantAccessError) {
          logSecurity(request, "tenant_access_rejected", actor.userId);
          const status = error.message === "forbidden" ? 403 : 404;
          return reply.code(status).send({ error: error.message });
        }
        throw error;
      }
    },
  );
}
