export type ExecutionMode = "local" | "remote" | "auto";

export interface WebLMLMOptions {
  baseURL?: string;
  execution?: ExecutionMode;
  apiKey?: string;
  fetch?: typeof fetch;
}

export interface ResponseRequest {
  model?: string;
  input: string;
  instructions?: string;
  stream?: boolean;
}

export interface WebLMLMResponse {
  id?: string;
  output?: string;
  text?: string;
  model?: string;
  [key: string]: unknown;
}

export interface ModelList {
  models: Array<Record<string, unknown>>;
  note?: string;
}

/** Minimal typed client for a WebLMLM-compatible gateway.
 * Do not embed privileged server API keys in browser applications.
 */
export class WebLMLM {
  private readonly baseURL: string;
  private readonly apiKey?: string;
  private readonly fetcher: typeof fetch;

  constructor(options: WebLMLMOptions = {}) {
    this.baseURL = (options.baseURL ?? "/v1").replace(/\/$/, "");
    this.apiKey = options.apiKey;
    this.fetcher = options.fetch ?? fetch;
  }

  async capabilities(): Promise<Record<string, unknown>> {
    return this.request("/capabilities", { method: "GET" });
  }

  async listModels(): Promise<ModelList> {
    return this.request("/models", { method: "GET" });
  }

  async generate(request: ResponseRequest): Promise<WebLMLMResponse> {
    return this.request("/responses", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request)
    });
  }

  private async request(path: string, init: RequestInit): Promise<any> {
    const headers = new Headers(init.headers);
    if (this.apiKey) headers.set("authorization", `Bearer ${this.apiKey}`);
    const response = await this.fetcher(`${this.baseURL}${path}`, { ...init, headers });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(body?.error?.message ?? `WebLMLM request failed: ${response.status}`);
      Object.assign(error, { status: response.status, code: body?.error?.code });
      throw error;
    }
    return body;
  }
}
