import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { getPrompt, listPrompts, renderPrompt } from "./prompt-registry.mjs";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const port = Number(process.env.PORT || 8787);
const allowedOrigin = process.env.WEBLMLM_CORS_ORIGIN || "http://localhost:5173";
const providerUrl = process.env.LMLM_PROVIDER_URL;
const providerKey = process.env.LMLM_API_KEY;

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
    return send(res, 200, { status: "ok", service: "weblmlm-gateway", version: "0.1.0", providerConfigured: Boolean(providerUrl) });
  }
  if (url.pathname === "/v1/capabilities" && req.method === "GET") {
    return send(res, 200, { service: "weblmlm", execution: ["browser-local", ...(providerUrl ? ["remote-provider"] : [])], providerConfigured: Boolean(providerUrl), tasks: ["responses", "chat.completions"] });
  }
  if (url.pathname === "/v1/models" && req.method === "GET") {
    return send(res, 200, { models: [], note: "No LMLM model artifacts are registered in this repository yet." });
  }

  if (url.pathname === "/v1/prompts" && req.method === "GET") {
    try {
      const prompts = await listPrompts({
        category: url.searchParams.get("category") || undefined,
        tag: url.searchParams.get("tag") || undefined,
        provider: url.searchParams.get("provider") || undefined
      });
      return send(res, 200, { apiVersion: "aps/v1", count: prompts.length, prompts });
    } catch (error) {
      return send(res, 500, { error: { code: "prompt_registry_error", message: "Prompt registry could not be loaded." } });
    }
  }
  if (url.pathname.startsWith("/v1/prompts/")) {
    const renderRoute = url.pathname.endsWith("/render");
    const promptPath = renderRoute ? url.pathname.slice(0, -"/render".length) : url.pathname;
    let promptId;
    try { promptId = decodeURIComponent(promptPath.slice("/v1/prompts/".length)); }
    catch { return send(res, 400, { error: { code: "invalid_prompt_id", message: "Malformed prompt identifier." } }); }
    if (!promptId || promptId.includes("/")) return send(res, 400, { error: { code: "invalid_prompt_id", message: "Invalid prompt identifier." } });
    try {
      const prompt = await getPrompt(promptId);
      if (!prompt) return send(res, 404, { error: { code: "prompt_not_found", message: "Prompt not found." } });
      if (req.method === "GET") return send(res, 200, prompt);
      if (req.method === "POST" && renderRoute) {
        const payload = await readBody(req);
        const rendered = renderPrompt(prompt, payload.variables || {});
        return send(res, 200, { id: prompt.id, version: prompt.version, input: rendered });
      }
    } catch (error) {
      const clientError = error instanceof TypeError || /Missing required|Unknown prompt variable|exceeds 100 KB/.test(error.message);
      return send(res, clientError ? 400 : 500, {
        error: { code: clientError ? "invalid_prompt_variables" : "prompt_registry_error", message: error.message }
      });
    }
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
