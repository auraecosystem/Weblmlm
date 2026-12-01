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
