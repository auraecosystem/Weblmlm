import test from "node:test";
import assert from "node:assert/strict";
import { getPrompt, listPrompts, renderPrompt } from "../server/prompt-registry.mjs";

test("lists APS prompts without exposing bodies", async () => {
  const result = await listPrompts({ provider: "lmlm" });
  assert.equal(result.length, 3);
  assert.equal("body" in result[0], false);
});

test("filters prompts by category", async () => {
  const result = await listPrompts({ category: "security" });
  assert.deepEqual(result.map((item) => item.id), ["web4-trust-protocol-review"]);
});

test("renders declared variables", async () => {
  const prompt = await getPrompt("lmlm-system-architect");
  const rendered = renderPrompt(prompt, { objective: "Design a tokenizer runtime." });
  assert.match(rendered, /Design a tokenizer runtime\./);
  assert.doesNotMatch(rendered, /{{objective}}/);
});

test("rejects missing required variables", async () => {
  const prompt = await getPrompt("lmlm-system-architect");
  assert.throws(() => renderPrompt(prompt, {}), /Missing required prompt variable/);
});

test("rejects undeclared variables", async () => {
  const prompt = await getPrompt("lmlm-system-architect");
  assert.throws(() => renderPrompt(prompt, { objective: "x", shell: "true" }), /Unknown prompt variable/);
});
