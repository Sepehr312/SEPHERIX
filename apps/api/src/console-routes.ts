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
import { createTenancy, TenantAccessError } from "./db/tenancy.ts";
import { consoleHtml, consoleScript } from "./console-page.ts";
import { beginTelegramLogin, verifyTelegramLogin } from "./telegram-oidc.ts";

const tokenPattern = /^[A-Za-z0-9_-]{43}$/;
const uuidPattern = "^[a-fA-F0-9]{8}(?:-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}$";
const token = () => randomBytes(32).toString("base64url");
const digest = (secret: string) =>
  createHash("sha256").update(secret).digest("hex");
const csrfFor = (secret: string) => digest(`console-csrf:${secret}`);
const nameSchema = {
  type: "string",
  minLength: 1,
  maxLength: 120,
  pattern: "^[^\\u0000]+$",
};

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
    if (error.statusCode === 429)
      return reply.code(429).send({ error: "rate_limited" });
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
      const fail = () => reply.redirect("/console?login=failed", 303);
      const callback = new URL(redirectUri);
      const queryStart = request.url.indexOf("?");
      if (queryStart < 0 || request.url.length > 8192) return fail();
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
        return fail();
      const verifier = await store.consumeChallenge(
        digest(state),
        digest(browser),
      );
      if (!verifier) return fail();
      reply.clearCookie(loginCookie, cookieOptions);
      const codes = callback.searchParams.getAll("code");
      if (codes.length !== 1 || !codes[0] || callback.searchParams.has("error"))
        return fail();
      let identity;
      try {
        identity = await verifyTelegramLogin(oidc, callback, state, verifier);
      } catch {
        return fail();
      }
      const session = token();
      const previous = request.cookies[sessionCookie];
      const account = await store.issue(
        identity,
        digest(session),
        previous && tokenPattern.test(previous) ? digest(previous) : null,
        config.absoluteSeconds,
      );
      if (!account) return fail();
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
      reply.code(403).send({ error: "forbidden_origin" });
      return;
    }
    const session = request.cookies[sessionCookie];
    if (!session || !tokenPattern.test(session)) {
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
      reply.code(403).send({ error: "invalid_csrf" });
      return;
    }
    const sessionDigest = digest(session);
    const userId = await store.touch(sessionDigest, config.idleSeconds);
    if (!userId) {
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

  app.post("/auth/logout", async (request, reply) => {
    const actor = await principal(request, reply, true);
    if (!actor) return;
    await store.revoke(actor.sessionDigest);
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
        if (hasCode(error, "42501"))
          return reply.code(403).send({ error: "forbidden" });
        throw error;
      }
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
        return await tenancy.readOwnedProject(
          actor.userId,
          tenantId,
          projectId,
        );
      } catch (error) {
        if (error instanceof TenantAccessError) {
          const status = error.message === "forbidden" ? 403 : 404;
          return reply.code(status).send({ error: error.message });
        }
        throw error;
      }
    },
  );
}
