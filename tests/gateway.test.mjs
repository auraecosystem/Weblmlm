import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";

const port = 18787 + Math.floor(Math.random() * 1000);
const child = spawn(process.execPath, ["server/index.mjs"], {
  env: { ...process.env, PORT: String(port), LMLM_PROVIDER_URL: "" },
  stdio: "ignore"
});
const base = `http://127.0.0.1:${port}`;

async function waitForServer() {
  for (let attempt = 0; attempt < 40; attempt++) {
    try {
      return await fetch(`${base}/v1/health`);
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  throw new Error("Gateway did not start in time.");
}

test("gateway exposes health, capabilities, empty model registry, and missing-provider behavior", async (t) => {
  t.after(() => child.kill("SIGTERM"));

  const healthResponse = await waitForServer();
  assert.equal(healthResponse.status, 200);
  const health = await healthResponse.json();
  assert.equal(health.status, "ok");
  assert.equal(health.providerConfigured, false);

  const capabilitiesResponse = await fetch(`${base}/v1/capabilities`);
  assert.equal(capabilitiesResponse.status, 200);
  const capabilities = await capabilitiesResponse.json();
  assert.ok(capabilities.execution.includes("browser-local"));
  assert.equal(capabilities.providerConfigured, false);

  const modelsResponse = await fetch(`${base}/v1/models`);
  assert.equal(modelsResponse.status, 200);
  assert.deepEqual((await modelsResponse.json()).models, []);

  const inferenceResponse = await fetch(`${base}/v1/responses`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ input: "test" })
  });
  assert.equal(inferenceResponse.status, 503);
  const failure = await inferenceResponse.json();
  assert.equal(failure.error.code, "provider_not_configured");
});
