const API_DEFINITIONS = [
  { id: "prompt", name: "Prompt API", globalName: "LanguageModel", method: "prompt", description: "Generate a response from a prompt." },
  { id: "summarize", name: "Summarizer API", globalName: "Summarizer", method: "summarize", description: "Summarize longer text." },
  { id: "detect", name: "Language Detector API", globalName: "LanguageDetector", method: "detect", description: "Identify likely input languages." },
  { id: "translate", name: "Translator API", globalName: "Translator", method: "translate", description: "Translate between supported language pairs." },
  { id: "write", name: "Writer API", globalName: "Writer", method: "write", description: "Draft new content." },
  { id: "rewrite", name: "Rewriter API", globalName: "Rewriter", method: "rewrite", description: "Transform existing content." },
  { id: "proofread", name: "Proofreader API", globalName: "Proofreader", method: "proofread", description: "Correct spelling and grammar." }
];

const state = { task: "prompt", capabilities: new Map(), activeSession: null, lastOutput: "" };
const $ = (selector) => document.querySelector(selector);
const input = $("#task-input");
const runButton = $("#run-button");
const output = $("#output");
const notice = $("#notice");

function setNotice(message, type = "info") {
  notice.textContent = message;
  notice.dataset.type = type;
}

function statusLabel(status) {
  return ({ available: "Available", downloadable: "Download required", downloading: "Downloading", unavailable: "Unavailable", unsupported: "Unsupported", error: "Check failed" })[status] || status;
}

async function inspectCapabilities() {
  const checks = await Promise.all(API_DEFINITIONS.map(async (definition) => {
    const api = globalThis[definition.globalName];
    if (!api || typeof api.availability !== "function" || typeof api.create !== "function") {
      return { ...definition, status: "unsupported" };
    }
    try {
      const options = definition.id === "translate" ? {
        sourceLanguage: $("#source-language").value.trim() || "en",
        targetLanguage: $("#target-language").value.trim() || "ja"
      } : undefined;
      const status = await api.availability(options);
      return { ...definition, status: status || "unavailable" };
    } catch (error) {
      return { ...definition, status: "error", error: error.message };
    }
  }));
  state.capabilities = new Map(checks.map((item) => [item.id, item]));
  renderCapabilities(checks);
  const ready = checks.filter((item) => item.status === "available").length;
  $("#capability-count").textContent = `${ready}/7`;
  $("#local-status").textContent = ready ? `${ready} ready` : "Limited";
  $("#runtime-label").textContent = ready ? `${ready} browser capabilities available` : "Browser AI support limited";
  $("#connection-dot").classList.toggle("online", ready > 0);
  return checks;
}

function renderCapabilities(items) {
  $("#capability-list").innerHTML = items.map((item) => `
    <article class="capability-row">
      <div class="capability-symbol">${item.id === "prompt" ? "✳" : item.id === "translate" ? "⇄" : item.id === "detect" ? "文" : "◈"}</div>
      <div class="capability-description"><strong>${item.name}</strong><small>${item.description}</small></div>
      <span class="status-pill ${item.status}">${statusLabel(item.status)}</span>
    </article>`).join("");
}

function selectTask(task) {
  state.task = task;
  document.querySelectorAll(".task-chip").forEach((button) => button.classList.toggle("selected", button.dataset.task === task));
  const labels = {
    prompt: ["YOUR PROMPT", "Ask the model a question…", "Prompt the browser-provided language model."],
    summarize: ["TEXT TO SUMMARIZE", "Paste the text you want summarized…", "Summarize a document or passage."],
    detect: ["TEXT TO ANALYZE", "Enter text in any language…", "Returns ranked language predictions and confidence scores."],
    translate: ["TEXT TO TRANSLATE", "Enter text to translate…", "Set source and target language codes below."],
    write: ["WRITING INSTRUCTIONS", "Describe what you want written…", "Generate a draft from your instructions."],
    rewrite: ["TEXT TO REWRITE", "Paste the text you want rewritten…", "The rewriter preserves the original intent while changing the expression."],
    proofread: ["TEXT TO PROOFREAD", "Paste text to check…", "Review spelling and grammar suggestions."]
  };
  const [label, placeholder, hint] = labels[task];
  $("#input-label").textContent = label;
  input.placeholder = placeholder;
  $("#input-hint").textContent = hint;
  $("#language-options").hidden = task !== "translate";
  setNotice(`${task} selected. Check device capability before execution.`);
}

function destroySession() {
  try { state.activeSession?.destroy?.(); } catch { /* best-effort cleanup */ }
  state.activeSession = null;
}

async function createTaskInstance(definition) {
  const api = globalThis[definition.globalName];
  const options = definition.id === "translate" ? {
    sourceLanguage: $("#source-language").value.trim(),
    targetLanguage: $("#target-language").value.trim()
  } : {};
  if (definition.id === "rewrite") options.sharedContext = "Rewrite user-provided text while preserving its intended meaning.";
  if (definition.id === "proofread") options.expectedInputLanguages = ["en"];
  return api.create(options);
}

async function executeTask() {
  const text = input.value.trim();
  if (!text) { setNotice("Enter some text before running the task.", "error"); return; }
  const definition = state.capabilities.get(state.task);
  if (!definition || definition.status === "unsupported" || definition.status === "unavailable" || definition.status === "error") {
    setNotice("This browser does not currently provide this capability. Connect a compatible local or remote LMLM runtime to use it.", "error");
    return;
  }
  if (state.task === "translate" && (!$("#source-language").value.trim() || !$("#target-language").value.trim())) {
    setNotice("Provide both source and target language codes.", "error"); return;
  }

  runButton.disabled = true;
  runButton.innerHTML = '<span class="spinner"></span> Running…';
  output.classList.remove("placeholder");
  output.textContent = "Initializing browser capability…";
  const started = performance.now();
  destroySession();

  try {
    // Create directly from the click handler so browser user-activation requirements are preserved.
    const instance = await createTaskInstance(definition);
    state.activeSession = instance;
    output.textContent = "Processing locally in the browser…";
    let result;
    switch (state.task) {
      case "prompt": result = await instance.prompt(text); break;
      case "summarize": result = await instance.summarize(text); break;
      case "detect": {
        const predictions = await instance.detect(text);
        result = predictions.map((item) => `${item.detectedLanguage} — ${(item.confidence * 100).toFixed(1)}%`).join("\n");
        break;
      }
      case "translate": result = await instance.translate(text); break;
      case "write": result = await instance.write(text); break;
      case "rewrite": result = await instance.rewrite(text); break;
      case "proofread": {
        const proofread = await instance.proofread(text);
        result = typeof proofread === "string" ? proofread : JSON.stringify(proofread, null, 2);
        break;
      }
      default: throw new Error("Unknown task.");
    }
    state.lastOutput = typeof result === "string" ? result : JSON.stringify(result, null, 2);
    output.textContent = state.lastOutput;
    $("#copy-button").disabled = false;
    $("#output-meta").textContent = `Completed locally · ${Math.round(performance.now() - started)} ms`;
    setNotice("Task completed. Input was processed by the browser capability.", "success");
  } catch (error) {
    output.textContent = error?.message || "The browser capability failed.";
    $("#output-meta").textContent = "Execution failed";
    setNotice(`Execution failed: ${error?.message || "Unknown error"}`, "error");
  } finally {
    destroySession();
    runButton.disabled = false;
    runButton.innerHTML = "<span>▶</span> Run task";
  }
}

document.querySelectorAll(".task-chip").forEach((button) => button.addEventListener("click", () => selectTask(button.dataset.task)));
document.querySelectorAll(".nav-item").forEach((button) => button.addEventListener("click", () => {
  document.querySelectorAll(".nav-item").forEach((item) => item.classList.toggle("active", item === button));
  const capabilities = button.dataset.view === "capabilities";
  $("#playground-view").hidden = capabilities;
  $("#capabilities-view").hidden = !capabilities;
}));
runButton.addEventListener("click", executeTask);
$("#clear-button").addEventListener("click", () => {
  input.value = ""; output.textContent = "Your result will appear here."; output.classList.add("placeholder");
  state.lastOutput = ""; $("#copy-button").disabled = true; $("#output-meta").textContent = "No task executed yet";
  $("#char-count").textContent = "0 characters"; setNotice("Workspace cleared.");
});
$("#copy-button").addEventListener("click", async () => {
  if (!state.lastOutput) return;
  try { await navigator.clipboard.writeText(state.lastOutput); setNotice("Output copied to clipboard.", "success"); }
  catch { setNotice("Clipboard access is unavailable in this context.", "error"); }
});
$("#refresh-button").addEventListener("click", async () => {
  $("#refresh-button").disabled = true; await inspectCapabilities(); $("#refresh-button").disabled = false;
  setNotice("Capability check completed.");
});
input.addEventListener("input", () => { $("#char-count").textContent = `${input.value.length.toLocaleString()} characters`; });
$("#source-language").addEventListener("change", inspectCapabilities);
$("#target-language").addEventListener("change", inspectCapabilities);
window.addEventListener("pagehide", destroySession);

inspectCapabilities().then(() => setNotice("Capability scan complete. Select a task to begin."));
