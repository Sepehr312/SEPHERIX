import assert from "node:assert/strict";
import { createServer } from "node:net";
import { test } from "node:test";
import { createRuntime } from "../src/runtime.ts";
import { readConfig } from "../src/config.ts";

test("live stays healthy and readiness returns a sanitized 503 when PostgreSQL is unreachable", async (t) => {
  const listener = createServer((socket) => socket.destroy());
  await new Promise<void>((resolve, reject) => {
    listener.once("error", reject);
    listener.listen(0, "127.0.0.1", resolve);
  });
  t.after(
    () => new Promise<void>((resolve) => listener.close(() => resolve())),
  );
  const address = listener.address();
  assert.ok(address && typeof address === "object");

  const { app } = createRuntime({ POSTGRES_PORT: String(address.port) }, false);
  t.after(() => app.close());
  const live = await app.inject("/health/live");
  assert.equal(live.statusCode, 200);
  assert.deepEqual(live.json(), { status: "live" });

  const ready = await app.inject("/health/ready");
  assert.equal(ready.statusCode, 503);
  assert.deepEqual(ready.json(), { status: "not_ready" });
});

test("environment validation rejects invalid ports and blank database names", () => {
  assert.throws(() => readConfig({ API_PORT: "65536" }), /API_PORT/);
  assert.throws(() => readConfig({ POSTGRES_DB: " " }), /POSTGRES_DB/);
});
