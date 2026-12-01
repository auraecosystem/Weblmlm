# LMLM mobile distribution plan

WebLMLM is the web access layer. Installing LMLM on a third-party phone requires a platform-specific application package and a compatible native LMLM runtime.

## Android

1. Build the Android runtime for supported ABIs (for example arm64-v8a).
2. Package the runtime and application shell as an Android App Bundle (AAB) for Play distribution or an APK for controlled sideloading.
3. Download the compatible model artifact into app-private storage after installation.
4. Verify artifact hashes and manifest signatures before loading.
5. Inspect memory, storage, CPU/GPU and runtime compatibility before selecting a model variant.
6. Update application runtime and model artifacts independently, with rollback to a known-good model version.

## iOS

1. Build a native runtime compatible with the supported iOS deployment target and device architectures.
2. Package the application as an IPA through the Apple signing and distribution workflow.
3. Store model files inside the app sandbox or another approved app container.
4. Respect iOS memory pressure, background execution limits and available storage.
5. Validate model compatibility and artifact integrity before initialization.
6. Deliver application updates through the applicable Apple distribution channel; deliver model updates through a separately versioned, authenticated artifact channel where policy permits.

## Web / installable web app

1. Compile a browser-compatible runtime for the selected model format.
2. Use WebAssembly and WebGPU only when the runtime/model combination supports them.
3. Download model shards through an authenticated manifest and verify SHA-256 hashes.
4. Cache artifacts with browser storage APIs where available; storage may be evicted by the browser or user.
5. Re-check device and browser capabilities on each session.
6. Offer remote execution only as a visible, policy-controlled fallback.

## Model variant selection

Do not infer that one artifact works on Android, iOS and web. Publish target-specific variants with explicit runtime, architecture, quantization, memory and storage requirements. Never rename an ONNX, Keras, GGUF, LiteRT or other model file to imply format compatibility.

## Current implementation status

This repository currently provides the web workbench and a gateway foundation. It does not yet contain native Android/iOS applications, a browser-compatible LMLM runtime, model weights, signing configuration, or an artifact distribution service. Those require the actual LMLM-Core build and model artifacts.
