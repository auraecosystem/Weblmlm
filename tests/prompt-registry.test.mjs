import test from "node:test";
import assert from "node:assert/strict";
import { createPromptRegistry } from "@auraecosystem/awesome-ai-prompts";

test("WebLMLM can discover APS prompt metadata", async () => {
  const registry = await createPromptRegistry();
  const prompts = await registry.list();
  assert.ok(prompts.length > 0);
  assert.ok(prompts.some(prompt => prompt.id === "lmlm.system.default"));
});

test("WebLMLM can render a prompt without invoking a model", async () => {
  const registry = await createPromptRegistry();
  const rendered = await registry.render("lmlm.system.default", { system_context: "runtime=local" });
  assert.match(rendered.text, /runtime=local/);
});
