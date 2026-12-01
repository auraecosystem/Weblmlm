import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const registryPath = resolve(fileURLToPath(new URL("..", import.meta.url)), "prompts/registry.json");

export async function loadPromptRegistry() {
  const raw = await readFile(registryPath, "utf8");
  const registry = JSON.parse(raw);
  if (registry.apiVersion !== "aps/v1" || !Array.isArray(registry.prompts)) {
    throw new Error("Invalid APS prompt registry.");
  }
  return registry;
}

export async function listPrompts(filters = {}) {
  const registry = await loadPromptRegistry();
  return registry.prompts
    .filter((prompt) => !filters.category || prompt.category === filters.category)
    .filter((prompt) => !filters.tag || prompt.tags.includes(filters.tag))
    .filter((prompt) => !filters.provider || prompt.providers.includes(filters.provider))
    .map(({ body, ...metadata }) => metadata);
}

export async function getPrompt(id) {
  const registry = await loadPromptRegistry();
  return registry.prompts.find((prompt) => prompt.id === id) ?? null;
}

export function renderPrompt(prompt, variables = {}) {
  if (!prompt) throw new Error("Prompt not found.");
  if (!variables || typeof variables !== "object" || Array.isArray(variables)) {
    throw new TypeError("variables must be an object.");
  }
  const declarations = new Map(prompt.variables.map((item) => [item.name, item]));
  for (const name of Object.keys(variables)) {
    if (!declarations.has(name)) throw new Error(`Unknown prompt variable: ${name}`);
  }
  for (const [name, declaration] of declarations) {
    const value = variables[name];
    if (declaration.required && (typeof value !== "string" || !value.trim())) {
      throw new Error(`Missing required prompt variable: ${name}`);
    }
    if (value !== undefined && typeof value !== "string") {
      throw new TypeError(`Prompt variable ${name} must be a string.`);
    }
    if (typeof value === "string" && value.length > 100_000) {
      throw new Error(`Prompt variable ${name} exceeds 100 KB.`);
    }
  }
  return prompt.body.replace(/{{\s*([a-z][a-z0-9_]*)\s*}}/g, (_, name) => variables[name] ?? "");
}
