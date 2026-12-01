# LMLM runtime integration contract

This document defines the boundary between WebLMLM and a real LMLM-Core/LMLM-Runtime implementation. It is an integration contract, not a claim that a model runtime is already included.

## Runtime responsibilities

The runtime implementation owns:

- model and tokenizer loading;
- vocabulary/tokenizer compatibility checks;
- inference and decoding;
- model memory allocation and release;
- CPU/GPU/accelerator backend selection;
- cancellation, timeouts, and streaming;
- model version and artifact integrity verification;
- hardware capability and memory requirements.

WebLMLM owns the browser/application experience, authenticated gateway, SDK, model discovery and distribution interfaces.

## Adapter interface

A runtime adapter should expose the following conceptual TypeScript interface:

```ts
export interface LmlmRuntimeAdapter {
  readonly id: string;
  readonly version: string;
  initialize(options?: RuntimeInitOptions): Promise<void>;
  capabilities(): Promise<RuntimeCapabilities>;
  listModels(): Promise<RuntimeModel[]>;
  loadModel(modelId: string, options?: LoadModelOptions): Promise<LoadedModel>;
  generate(request: GenerationRequest): Promise<AsyncIterable<GenerationEvent>>;
  unloadModel(modelId: string): Promise<void>;
  dispose(): Promise<void>;
}
```

The concrete types must be defined by the runtime integration package. Do not make WebLMLM infer tokenizer formats, tensor layouts, quantization schemes, or binary compatibility from a filename.

## Execution lifecycle

1. Read a signed model manifest.
2. Check target platform, architecture, runtime version, tokenizer version, memory and storage requirements.
3. Download or locate the artifact from a trusted source.
4. Verify signature and SHA-256 checksums before loading.
5. Initialize the runtime and load the selected model.
6. Stream or return inference events.
7. Support cancellation and release model/session resources.
8. Record runtime/model versions and non-sensitive execution diagnostics.

## Provider gateway compatibility

The current Node gateway accepts a server-configured provider URL through `LMLM_PROVIDER_URL` and forwards JSON requests to it. A runtime service can be connected when it implements the expected endpoint contract.

- `POST /v1/responses`
- `POST /v1/chat/completions`

The provider owns the authoritative request/response schema. Before claiming compatibility, add contract tests against the actual runtime service, including streaming, errors, cancellation, and model selection.

## Local and remote routing policy

The intended selection order is:

1. Installed LMLM runtime with a compatible model.
2. Browser-local LMLM runtime and verified browser-compatible artifact.
3. Explicitly identified browser-native task adapter, only when policy allows.
4. Configured remote LMLM provider, subject to user consent and authorization.

Remote fallback must not silently receive content that was intended to remain local. Surface the selected execution mode and provider to the user.

## Required integration inputs

A production adapter cannot be implemented accurately until the LMLM runtime supplies:

- repository/package and supported runtime API;
- model artifact format and tokenizer format/version;
- supported operating systems and CPU architectures;
- supported inference backends;
- model manifest and integrity/signature format;
- request/response and streaming contract;
- cancellation and resource lifecycle semantics;
- a small test model or fixture with expected outputs.

## Current status

WebLMLM currently contains a browser workbench, a provider-neutral gateway foundation, a TypeScript gateway client, and a model manifest schema. It does not yet contain LMLM-Core, LMLM-Runtime, model weights, or a verified runtime adapter. This boundary is deliberate: an adapter must target a real runtime API rather than inventing one.
