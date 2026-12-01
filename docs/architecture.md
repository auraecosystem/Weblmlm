# WebLMLM architecture

## Product boundary

- **LMLM-Core** is the inbuilt model and intelligence implementation.
- **LMLM-Runtime** loads and executes LMLM on supported hardware.
- **WebLMLM** is the web access, application, SDK, distribution, and gateway layer.
- Browser-native AI APIs are optional adapters. They are not LMLM-Core and must never be presented as an installed LMLM model.

## Execution policy

The product target is all platforms with local-first execution and optional remote fallback.

1. Prefer an installed LMLM runtime when a compatible model is present.
2. Otherwise use a compatible browser-local runtime and downloaded model artifact when supported.
3. Use browser-native AI task APIs only as explicitly identified optional adapters.
4. Use a remote LMLM provider only when configured, authorized, and permitted by the user's privacy policy.
5. If no valid execution provider exists, return a clear unsupported/provider-unavailable result. Never fabricate inference output.

## Browser task adapters

The workbench probes these globals independently:

| Task | Browser global | Operation |
|---|---|---|
| Prompt | `LanguageModel` | `prompt()` |
| Summarization | `Summarizer` | `summarize()` |
| Language detection | `LanguageDetector` | `detect()` |
| Translation | `Translator` | `translate()` |
| Writing | `Writer` | `write()` |
| Rewriting | `Rewriter` | `rewrite()` |
| Proofreading | `Proofreader` | `proofread()` |

Support varies by browser, platform, version, device and language/model availability. A capability scan is advisory; creation and execution can still fail. Browser APIs may download models and may require transient user activation. This app creates sessions directly from the Run button handler and destroys sessions after use.

## Gateway contract

- `GET /v1/health`: gateway health and provider configuration state.
- `GET /v1/capabilities`: execution modes and exposed task families.
- `POST /v1/responses`: forwards a request to a configured LMLM provider.
- `POST /v1/chat/completions`: forwards a compatible chat request to a configured provider.

The gateway does not implement LMLM inference. Configure `LMLM_PROVIDER_URL` and optional `LMLM_API_KEY` on the server. The secret is never sent to the browser. The provider URL is fixed by server configuration rather than accepted from user input, avoiding an arbitrary-URL proxy.

Production deployment must add identity/authentication, per-user authorization, quotas, request-size limits, audit controls, TLS, provider allowlisting, and explicit retention policy. The current gateway is a development foundation, not a production security perimeter.

## Model distribution contract (next integration)

A production model registry should publish signed manifests containing model ID, version, artifact hashes, tokenizer/vocabulary versions, supported runtime targets, quantization, minimum memory/storage requirements, supported tasks, license, and update channel. Artifacts should be downloaded from a trusted origin and verified before loading. Do not assume a Keras, ONNX, GGUF, LiteRT, or MediaPipe artifact is interchangeable.

## Mobile distribution

- Android: package a compatible native runtime in an APK/AAB; keep model artifacts versioned and downloadable into app-private storage.
- iOS: package a compatible native runtime in an IPA; store model artifacts in the application sandbox and respect platform memory/background execution constraints.
- Web: use a browser-compatible runtime (for example WASM/WebGPU when the model format and browser support it) and persistent browser storage where available.

A single model build may not be suitable for all three targets. Build and validate target-specific artifacts from the LMLM model architecture.

## Security and privacy

- Never ship privileged provider keys in JavaScript bundles.
- Use short-lived, scoped client credentials if browser-to-gateway authentication is introduced.
- Do not upload user prompts for local execution.
- Make remote execution visible and opt-in where sensitive data may be involved.
- Treat model output as untrusted text; render with text nodes, not `innerHTML`.
- Apply origin restrictions and rate limits at the gateway.

## Prompt intelligence layer

WebLMLM consumes a versioned APS-1.0 registry snapshot from the Awesome-ai-prompt repository. The snapshot is vendored at `prompts/registry.json`; runtime does not fetch prompt content from a remote repository.

The gateway supports prompt discovery, retrieval, and deterministic variable rendering. Rendering is a content operation, not inference. Callers pass the rendered input to the existing responses endpoint when they want model execution. Prompt text and variable values are untrusted input and do not authorize tools, change provider configuration, or bypass runtime policy.
