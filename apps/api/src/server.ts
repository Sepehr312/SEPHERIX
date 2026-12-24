import { createRuntime } from "./runtime.ts";

const { app, port } = createRuntime(process.env);

async function shutdown() {
  process.removeListener("SIGINT", shutdown);
  process.removeListener("SIGTERM", shutdown);
  try {
    await app.close();
  } catch {
    app.log.error("API shutdown failed");
    process.exitCode = 1;
  }
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

try {
  await app.listen({ host: "127.0.0.1", port });
} catch {
  app.log.error({ port }, "API listen failed");
  process.exitCode = 1;
  await shutdown();
}
