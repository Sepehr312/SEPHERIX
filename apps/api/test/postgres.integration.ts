import assert from "node:assert/strict";
import { test } from "node:test";
import { createRuntime } from "../src/runtime.ts";

test("readiness returns 200 after PostgreSQL answers a query", async (t) => {
  const { app } = createRuntime(process.env, false);
  t.after(() => app.close());
  const response = await app.inject("/health/ready");
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), { status: "ready" });
});
