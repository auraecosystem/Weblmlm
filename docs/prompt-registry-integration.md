# Awesome AI Prompts integration

WebLMLM consumes the APS-1.0 registry from the pinned
`@auraecosystem/awesome-ai-prompts` Git dependency.

## HTTP endpoints

- `GET /v1/prompts` — list prompt metadata; supports `category`, `tag`, and `q` query parameters.
- `GET /v1/prompts/:id` — fetch a prompt, including its template body and metadata.
- `POST /v1/prompts/:id/render` — render a prompt with `{"variables": {...}}`.

The integration provides prompt discovery and deterministic template rendering.
It does not execute a model. Pass rendered text to the existing LMLM inference
runtime through `POST /v1/responses`.

Set `APS_PROMPTS_DIR` on the gateway to override the package's bundled prompt
directory. Prompt content is untrusted data; tool and resource permissions remain
under the LMLM runtime's policy engine.
