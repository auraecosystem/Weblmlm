# WebLMLM developer guide

WebLMLM is the web-facing application, SDK, API, and distribution layer for the inbuilt LMLM model/runtime.

## Start the workbench

Requirements: Node.js 20 or newer.

```bash
git clone https://github.com/auraecosystem/Weblmlm.git
cd Weblmlm
npm install
npm run dev
```

Open the local address printed by Vite. The workbench checks which browser-native AI task APIs are available and only runs tasks supported by the current browser.

## Start the gateway

In another terminal:

```bash
npm run server
```

The gateway listens on port 8787 by default. Check `GET /v1/health`, `GET /v1/capabilities`, and `GET /v1/models`.

## Configure an LMLM provider

Set `LMLM_PROVIDER_URL` on the server environment to the endpoint of a trusted LMLM-compatible inference service. Set `LMLM_API_KEY` if that service requires a bearer token. Never put this key in browser JavaScript or a public client bundle.

Until a real provider is configured, inference routes intentionally return `503 provider_not_configured`. The repository does not currently contain LMLM-Core, model weights, or native mobile runtime binaries.

## Understand the execution layers

1. **LMLM-Core** — the model and intelligence implementation.
2. **LMLM-Runtime** — model loading, tokenization, execution, memory management, and hardware backends.
3. **WebLMLM** — browser workbench, SDK, gateway, model distribution, and application interfaces.
4. **Optional browser adapters** — browser-provided task APIs; these are not LMLM-Core.

## Documentation

- [Architecture and execution policy](../../architecture.md)
- [HTTP API](../../api.md)
- [Mobile distribution](../../mobile-distribution.md)
- [Model manifest schema](../../../models/manifest.schema.json)
- [Repository README](../../../README.md)
