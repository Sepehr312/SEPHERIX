import { randomUUID } from "node:crypto";
import Fastify from "fastify";
import type { FastifyServerOptions } from "fastify";

export function buildApp(
  checkDatabase: () => Promise<void>,
  logger: FastifyServerOptions["logger"] = false,
) {
  const app = Fastify({
    logger,
    disableRequestLogging: true,
    requestIdHeader: false,
    genReqId: () => randomUUID(),
  });

  app.get("/health/live", async () => ({ status: "live" }));
  app.get("/health/ready", async (request, reply) => {
    try {
      await checkDatabase();
      return { status: "ready" };
    } catch {
      request.log.warn("Database readiness check failed");
      return reply.code(503).send({ status: "not_ready" });
    }
  });

  return app;
}
