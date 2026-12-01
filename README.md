# WebLMLM

**WebLMLM is the web access, application, and distribution layer for LMLM.** LMLM remains the inbuilt model and intelligence runtime; WebLMLM provides browser experiences, developer interfaces, and secure connections to installed or hosted LMLM runtimes.

This repository starts with a runnable browser AI workbench and a provider-neutral HTTP gateway foundation.

## What works in this repository

- Browser capability discovery for Prompt, Summarizer, Language Detector, Translator, Writer, Rewriter, and Proofreader APIs.
- A browser workbench that executes supported browser-native tasks locally.
- Graceful unsupported/unavailable handling; no fake model responses.
- A Node.js gateway with health and capability endpoints and an optional server-side LMLM provider proxy.
- A TypeScript SDK foundation.
- Local-first execution design with optional remote inference.

## Requirements

- Node.js 20 or newer.
- A modern browser. Browser-native AI APIs are experimental or availability-limited and are not supported uniformly across browsers or mobile devices.
- HTTPS in deployed environments for secure-context browser APIs.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. To run the gateway:

```bash
npm run server
```

The gateway listens on `http://localhost:8787` by default. It exposes `GET /v1/health` and `GET /v1/capabilities`.

To enable remote LMLM inference, configure `LMLM_PROVIDER_URL` and optionally `LMLM_API_KEY` in the server environment. The provider URL and secret remain server-side; never place privileged credentials in browser code.

## Important model boundary

This repository does not include LMLM model weights or the LMLM-Core inference runtime. Browser-native APIs are optional adapters, not LMLM itself. The gateway returns an explicit `503 provider_not_configured` response until a real LMLM-compatible provider is connected.

## Documentation

- [Developer guide](docs/site/en/guide/index.md)
- [Architecture](docs/architecture.md)
- [HTTP API](docs/api.md)
- [Runtime integration contract](docs/runtime-integration.md)
- [Mobile distribution](docs/mobile-distribution.md)
- [Model manifest schema](models/manifest.schema.json)
- [Existing build notes](docs/build.md)

## Prompt library

WebLMLM includes a reviewed APS-1.0 prompt registry snapshot. The gateway exposes `GET /v1/prompts`, `GET /v1/prompts/:id`, and `POST /v1/prompts/:id/render`. The TypeScript SDK provides `listPrompts`, `getPrompt`, and `renderPrompt`.

Prompt rendering only substitutes declared variables. To run a rendered prompt, pass its `input` to `WebLMLM.generate()`. The configured LMLM-compatible provider remains responsible for inference; prompt metadata never grants tools or permissions.

The source prompt library is maintained separately in [Awesome-ai-prompt](https://github.com/auraecosystem/Awesome-ai-prompt). WebLMLM vendors a reviewed registry snapshot so runtime operation does not depend on GitHub availability.
