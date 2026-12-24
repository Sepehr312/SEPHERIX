import pg from "pg";
import { createTenancy } from "./db/tenancy.ts";
import { buildApp } from "./app.ts";
import { readConfig } from "./config.ts";

export function createRuntime(env: NodeJS.ProcessEnv, log = true) {
  const config = readConfig(env);
  const pool = new pg.Pool(config.postgres);
  const app = buildApp(async () => {
    await pool.query("SELECT 1");
  }, log);

  pool.on("error", () => app.log.warn("Idle database connection failed"));
  app.addHook("onClose", async () => pool.end());

  return { app, port: config.port, tenancy: createTenancy(pool) };
}
