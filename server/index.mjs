import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { createPromptRegistry } from "@auraecosystem/awesome-ai-prompts";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const port = Number(process.env.PORT || 8787);
const allowedOrigin = process.env.WEBLMLM_CORS_ORIGIN || "http://localhost:5173";
const providerUrl = process.env.LMLM_PROVIDER_URL;
const providerKey = process.env.LMLM_API_KEY;
const promptRegistry = await createPromptRegistry({
  rootDir: process.env.APS_PROMPTS_DIR
});

const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml" };
const send = (res, status, body) => { res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }); res.end(JSON.stringify(body)); };
const readBody = async (req) => {
  let body = "";
  for await (const chunk of req) { body += chunk; if (body.length > 1_000_000) throw new Error("Request body exceeds 1 MB."); }
  return body ? JSON.parse(body) : {};
};

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin;
  if (origin && origin === allowedOrigin) res.setHeader("access-control-allow-origin", origin);
  res.setHeader("vary", "Origin");
  res.setHeader("access-control-allow-methods", "GET,POST,OPTIONS");
  res.setHeader("access-control-allow-headers", "content-type,authorization");
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }

  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  if (url.pathname === "/v1/health" && req.method === "GET") {
    return send(res, 200, { status: "ok", service: "weblmlm-gateway", version: "0.2.0", providerConfigured: Boolean(providerUrl) });
  }
  if (url.pathname === "/v1/capabilities" && req.method === "GET") {
    return send(res, 200, { service: "weblmlm", execution: ["browser-local", ...(providerUrl ? ["remote-provider"] : [])], providerConfigured: Boolean(providerUrl), tasks: ["responses", "chat.completions"], promptRegistry: { enabled: true, specification: "APS-1.0", endpoints: ["/v1/prompts", "/v1/prompts/:id", "/v1/prompts/:id/render"] } });
  }
  if (url.pathname === "/v1/prompts" && req.method === "GET") {
    try {
      const prompts = await promptRegistry.list({
        category: url.searchParams.get("category") || undefined,
        tag: url.searchParams.get("tag") || undefined,
        query: url.searchParams.get("q") || undefined
      });
      return send(res, 200, { specification: "APS-1.0", count: prompts.length, prompts });
    } catch (error) {
      return send(res, 500, { error: { code: "prompt_registry_error", message: error.message } });
    }
  }
  const promptMatch = url.pathname.match(/^\/v1\/prompts\/([a-z0-9._-]+)(?:\/(render))?$/);
  if (promptMatch && req.method === "GET" && !promptMatch[2]) {
    try {
      const prompt = await promptRegistry.get(promptMatch[1]);
      if (!prompt) return send(res, 404, { error: { code: "prompt_not_found", message: "Prompt not found." } });
      return send(res, 200, { specification: "APS-1.0", prompt });
    } catch (error) {
      return send(res, 500, { error: { code: "prompt_registry_error", message: error.message } });
    }
  }
  if (promptMatch && promptMatch[2] === "render" && req.method === "POST") {
    try {
      const payload = await readBody(req);
      const rendered = await promptRegistry.render(promptMatch[1], payload.variables || {});
      if (!rendered) return send(res, 404, { error: { code: "prompt_not_found", message: "Prompt not found." } });
      return send(res, 200, { specification: "APS-1.0", rendered });
    } catch (error) {
      return send(res, 400, { error: { code: "prompt_render_error", message: error.message } });
    }
  }
  if (url.pathname === "/v1/models" && req.method === "GET") {
    return send(res, 200, { models: [], note: "No LMLM model artifacts are registered in this repository yet." });
  }
  if ((url.pathname === "/v1/responses" || url.pathname === "/v1/chat/completions") && req.method === "POST") {
    if (!providerUrl) return send(res, 503, { error: { code: "provider_not_configured", message: "No LMLM inference provider is configured. Set LMLM_PROVIDER_URL on the server." } });
    try {
      const payload = await readBody(req);
      const upstream = await fetch(providerUrl, {
        method: "POST",
        headers: { "content-type": "application/json", ...(providerKey ? { authorization: `Bearer ${providerKey}` } : {}) },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(120_000)
      });
      const contentType = upstream.headers.get("content-type") || "application/json";
      res.writeHead(upstream.status, { "content-type": contentType, "cache-control": "no-store" });
      if (!upstream.body) return res.end();
      return upstream.body.pipeTo(new WritableStream({ write(chunk) { res.write(chunk); }, close() { res.end(); }, abort() { res.end(); } }));
    } catch (error) {
      return send(res, 502, { error: { code: "upstream_error", message: error.message } });
    }
  }

  if (req.method !== "GET" || url.pathname.startsWith("/v1/")) return send(res, 404, { error: { code: "not_found", message: "Route not found." } });
  let pathname;
  try { pathname = url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname); }
  catch { return send(res, 400, { error: { code: "bad_path", message: "Malformed URL path." } }); }
  const filePath = resolve(root, `.${pathname}`);
  const relativePath = relative(root, filePath);
  if (relativePath === ".." || relativePath.startsWith(`..${sep}`) || resolve(filePath) === resolve(root, "..")) {
    return send(res, 403, { error: { code: "forbidden", message: "Invalid path." } });
  }
  try {
    const data = await readFile(filePath);
    res.writeHead(200, { "content-type": mime[extname(filePath)] || "application/octet-stream" });
    res.end(data);
  } catch {
    send(res, 404, { error: { code: "not_found", message: "File not found." } });
  }
});

server.listen(port, () => process.stdout.write(`WebLMLM gateway listening on http://localhost:${port}\n`));
