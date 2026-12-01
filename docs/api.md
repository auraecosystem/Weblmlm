# WebLMLM HTTP API v0.1

All routes are relative to the gateway base URL.

## GET /v1/health

Returns service health and whether an upstream LMLM provider is configured.

## GET /v1/capabilities

Returns supported gateway execution modes and task families. Browser-local capabilities are discovered independently by the browser workbench.

## GET /v1/models

Returns registered model metadata. The initial repository returns an empty `models` array because no LMLM model artifacts have been registered yet.

## POST /v1/responses

Request:

```json
{
  "model": "lmlm-default",
  "input": "Explain local-first inference.",
  "instructions": "Be concise",
  "stream": false
}
```

The gateway forwards the JSON request to the server-configured provider URL. The provider owns the authoritative response schema.

## POST /v1/chat/completions

Forwards a chat-compatible request to the configured provider.

## Error format

```json
{
  "error": {
    "code": "provider_not_configured",
    "message": "No LMLM inference provider is configured."
  }
}
```

Common status codes: 400 invalid JSON/path, 403 invalid static path, 404 unknown route, 502 upstream failure, 503 provider not configured.

## Authentication

The development gateway does not yet implement end-user authentication. The optional upstream key is configured server-side as `LMLM_API_KEY`; it is never exposed to the client. Production authentication, tenant isolation, quotas and authorization are required before public deployment.

## Prompt registry (APS-1.0)

WebLMLM vendors a reviewed APS registry snapshot at `prompts/registry.json`. It does not fetch prompt content from GitHub at runtime.

### GET /v1/prompts

Returns prompt metadata. Optional filters: `category`, `tag`, and `provider`.

### GET /v1/prompts/:id

Returns one prompt including its body, declared variables, source path, version, and source checksum.

### POST /v1/prompts/:id/render

Request:

```json
{
  "variables": {
    "objective": "Design a local tokenizer runtime."
  }
}
```

Returns a rendered `input` string. Missing required variables, undeclared variables, non-string values, and oversized values are rejected.

Rendering is not inference. Pass the returned input to `POST /v1/responses` to invoke a configured LMLM-compatible provider. The existing provider configuration and execution policy remain authoritative.
