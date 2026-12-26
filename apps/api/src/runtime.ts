import pg from "pg";
import { createTenancy } from "./db/tenancy.ts";
import { createConsoleAuthStore } from "./db/console-auth.ts";
import { createForgeStorage } from "./db/forge.ts";
import { createPreviewStorage } from "./db/preview.ts";
import { registerPreview } from "./preview.ts";
import { buildApp } from "./app.ts";
import { readConfig } from "./config.ts";
import { readAuthConfig } from "./auth-config.ts";
import { registerConsole } from "./console-routes.ts";
import { createTelegramOidc } from "./telegram-oidc.ts";

export function createRuntime(env: NodeJS.ProcessEnv, log = true) {
  const config = readConfig(env);
  const auth = readAuthConfig(env);
  const pool = new pg.Pool(config.postgres);
  const app = buildApp(async () => {
    await pool.query("SELECT 1");
  }, log);

  const tenancy = createTenancy(pool);
  if (auth) {
    const oidc = createTelegramOidc(auth.clientId, auth.clientSecret);
    const sessions = createConsoleAuthStore(pool);
    const forge = createForgeStorage(pool);
    const preview = createPreviewStorage(pool);
    app.register(async (scope) => {
      await registerConsole(scope, auth, oidc, sessions, tenancy, forge);
      registerPreview(scope, auth, preview, tenancy, forge, sessions.touch);
    });
    let cleanup: Promise<void> | undefined;
    const timer = setInterval(() => {
      cleanup ??= preview
        .cleanup()
        .catch(() => app.log.warn("Preview cleanup failed"))
        .finally(() => {
          cleanup = undefined;
        });
    }, 60_000).unref();
    app.addHook("onClose", async () => {
      clearInterval(timer);
      await cleanup;
    });
  }

  pool.on("error", () => app.log.warn("Idle database connection failed"));
  app.addHook("onClose", async () => pool.end());

  return { app, port: config.port, tenancy };
}
