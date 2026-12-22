"use strict";

const MODEL_CATALOG = window.LLM_MODEL_CATALOG;
const resolveCatalogModel = window.resolveCatalogModelSelection;
const COST_ENGINE = window.TokenwiseCostEngine;
const INDIA_LOCALE = window.IndiaLocale;
const INDIA_CURRENCY = window.IndiaCurrency;
const TASKS = [
  ["chat", "Chat / assistant"],
  ["classification", "Classification / extraction"],
  ["summarisation", "Summarisation"],
  ["code", "Code generation"],
  ["rag", "RAG / Q&A"],
  ["agentic", "Agentic / multi-step"]
];
const QUALITY = [
  ["frontier", "Must stay frontier"],
  ["balanced", "Good enough is fine"],
  ["cheap", "Cheapest that works"]
];
const STORAGE_KEY = "tokenwise-workloads-v1";
const INFERRED_FIELD_BY_INPUT = {
  name: "name",
  provider: "provider",
  model: "model",
  requests: "requestsPerMonth",
  inputTokens: "inputTokens",
  outputTokens: "outputTokens",
  task: "task",
  quality: "quality",
  repeated: "repeatedPrefixPercent",
  batchable: "batchablePercent"
};
const PROVIDERS = ["OpenAI", "Anthropic", "Google", "Mistral", "DeepSeek", "Groq"];
const root = document.getElementById("workloads");
let toastTimer;
let calculateTimer;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function money(value) {
  return INDIA_CURRENCY.formatInrFromUsd(value);
}

function numberField(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function displayNumber(value, fallback) {
  return value === null ? "" : numberField(value, fallback);
}

function formNumber(field) {
  const value = field.value.trim();
  return value === "" ? null : numberField(value);
}

function isFieldInferred(fields, inputName) {
  return fields.includes(INFERRED_FIELD_BY_INPUT[inputName]);
}

function fieldLabel(text, inputName, inferredFields) {
  const field = INFERRED_FIELD_BY_INPUT[inputName];
  const marker = isFieldInferred(inferredFields, inputName)
    ? `<span class="inferred-field" data-inferred-field="${field}">INFERRED</span>`
    : "";
  return `<label data-label-for="${inputName}">${text}${marker}</label>`;
}

function inferredFieldsFor(card) {
  return JSON.parse(card.dataset.inferredFields || "[]");
}

function setFieldInferred(card, inputName, inferred) {
  const field = INFERRED_FIELD_BY_INPUT[inputName];
  if (!field) return;
  const fields = new Set(inferredFieldsFor(card));
  if (inferred) fields.add(field);
  else fields.delete(field);
  card.dataset.inferredFields = JSON.stringify([...fields]);

  const label = card.querySelector(`[data-label-for="${inputName}"]`);
  let marker = label.querySelector(".inferred-field");
  if (inferred && !marker) {
    marker = document.createElement("span");
    marker.className = "inferred-field";
    marker.dataset.inferredField = field;
    marker.textContent = "INFERRED";
    label.appendChild(marker);
  } else if (!inferred && marker) {
    marker.remove();
  }
}

function defaultWorkload() {
  return {
    provider: "OpenAI", model: "GPT-6.2 Sol", requests: 40000,
    inputTokens: 1400, outputTokens: 300, task: "chat",
    quality: "balanced", repeated: 50, batchable: 20, name: "Support assistant"
  };
}

function migrateWorkloadModel(line) {
  const selection = resolveCatalogModel(line.provider, line.model);
  if (!selection.changed) return line;
  return {
    ...line,
    model: selection.model,
    modelNotice: `${line.model || "Saved model"} is no longer in the current catalogue. Updated to ${selection.model}; please review it before estimating.`
  };
}

function modelOptions(provider, selected) {
  return MODEL_CATALOG.filter((model) => model.provider === provider)
    .map((model) => {
      const tier = model.tier === 3 ? "Flagship" : model.tier === 2 ? "Mid-tier" : "Smallest";
      return `<option value="${escapeHtml(model.model)}" ${model.model === selected ? "selected" : ""}>${escapeHtml(model.model)} — ${tier}</option>`;
    })
    .join("");
}

function workloadCard(data = defaultWorkload(), index = root.children.length, inferred = false) {
  const card = document.createElement("article");
  card.className = "workload-card";
  const inferredFields = Array.isArray(data.inferredFields) ? data.inferredFields : [];
  const requiresReview = inferred && data.requiresReview !== false;
  card.dataset.inferred = inferred ? "true" : "false";
  card.dataset.requiresReview = requiresReview ? "true" : "false";
  card.dataset.inferredFields = JSON.stringify(inferredFields);
  const defaultProviderModel = MODEL_CATALOG.find((model) => model.provider === data.provider);
  const modelOptionsHtml = modelOptions(data.provider, data.model || (defaultProviderModel && defaultProviderModel.model));
  const numberValue = (field, fallback) => displayNumber(data[field], fallback);
  card.innerHTML = `
    <div class="workload-card-head">
      <div class="workload-name"><span class="workload-index">${index + 1}</span> WORKLOAD ${index + 1}${inferred ? `<span class="inferred-badge">${requiresReview ? "✳ INFERRED — REVIEW" : "✳ REVIEWED"}</span>` : ""}</div>
      <button class="remove-workload" type="button" aria-label="Remove workload ${index + 1}">×</button>
    </div>
    <div class="field-grid">
      <div class="form-field full">
        ${fieldLabel("WORKLOAD NAME", "name", inferredFields)}
        <input data-field="name" maxlength="60" value="${escapeHtml(data.name || `Workload ${index + 1}`)}" aria-label="Workload name" />
      </div>
      <div class="form-field">
        ${fieldLabel("PROVIDER", "provider", inferredFields)}
        <select data-field="provider" aria-label="Provider">${PROVIDERS.map((provider) => `<option ${provider === data.provider ? "selected" : ""}>${provider}</option>`).join("")}</select>
      </div>
      <div class="form-field">
        ${fieldLabel("MODEL", "model", inferredFields)}
        <select data-field="model" aria-label="Model">${modelOptionsHtml}</select>
      </div>
      ${data.modelNotice ? `<p class="model-warning" role="status">${escapeHtml(data.modelNotice)}</p>` : ""}
      <div class="form-field">
        ${fieldLabel("REQUESTS / MONTH", "requests", inferredFields)}
        <input data-field="requests" type="number" min="0" step="1000" value="${numberValue("requests", 40000)}" aria-label="Requests per month" />
      </div>
      <div class="form-field">
        ${fieldLabel("TASK TYPE", "task", inferredFields)}
        <select data-field="task" aria-label="Task type">${TASKS.map(([value, label]) => `<option value="${value}" ${data.task === value ? "selected" : ""}>${label}</option>`).join("")}</select>
      </div>
      <div class="form-field">
        ${fieldLabel("INPUT TOKENS / REQUEST", "inputTokens", inferredFields)}
        <input data-field="inputTokens" type="number" min="0" step="100" value="${numberValue("inputTokens", 1400)}" aria-label="Average input tokens per request" />
      </div>
      <div class="form-field">
        ${fieldLabel("OUTPUT TOKENS / REQUEST", "outputTokens", inferredFields)}
        <input data-field="outputTokens" type="number" min="0" step="100" value="${numberValue("outputTokens", 300)}" aria-label="Average output tokens per request" />
      </div>
      <div class="form-field full">
        ${fieldLabel("QUALITY &amp; FLEXIBILITY", "quality", inferredFields)}
        <select data-field="quality" aria-label="Quality requirement">${QUALITY.map(([value, label]) => `<option value="${value}" ${data.quality === value ? "selected" : ""}>${label}</option>`).join("")}</select>
      </div>
      <div class="form-field">
        ${fieldLabel("REPEATED INPUT PREFIX · CACHING", "repeated", inferredFields)}
        <div class="slider-line"><input data-field="repeated" type="range" min="0" max="100" step="5" value="${numberValue("repeated", 0)}" aria-label="Share of input tokens repeated" /><output class="range-value">${numberValue("repeated", 0)}%</output></div>
      </div>
      <div class="form-field">
        ${fieldLabel("CAN WAIT UP TO 24H · BATCH", "batchable", inferredFields)}
        <div class="slider-line"><input data-field="batchable" type="range" min="0" max="100" step="5" value="${numberValue("batchable", 0)}" aria-label="Share of requests that can wait for batch" /><output class="range-value">${numberValue("batchable", 0)}%</output></div>
      </div>
      ${requiresReview ? '<button class="review-draft" type="button">I’ve reviewed this draft</button>' : ""}
    </div>`;
  root.appendChild(card);
  refreshIndexes();
  return card;
}

function refreshIndexes() {
  [...root.children].forEach((card, index) => {
    card.querySelector(".workload-index").textContent = String(index + 1);
    card.querySelector(".workload-name").childNodes.forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) node.textContent = ` WORKLOAD ${index + 1}`;
    });
    card.querySelector(".remove-workload").setAttribute("aria-label", `Remove workload ${index + 1}`);
  });
}

function readWorkloads() {
  return [...root.querySelectorAll(".workload-card")].map((card) => {
    const get = (field) => card.querySelector(`[data-field="${field}"]`);
    return {
      name: get("name").value.trim() || "Untitled workload",
      provider: get("provider").value,
      model: get("model").value,
      requests: formNumber(get("requests")),
      inputTokens: formNumber(get("inputTokens")),
      outputTokens: formNumber(get("outputTokens")),
      task: get("task").value,
      quality: get("quality").value,
      repeated: numberField(get("repeated").value),
      batchable: numberField(get("batchable").value),
      inferredFields: inferredFieldsFor(card),
      requiresReview: card.dataset.requiresReview === "true"
    };
  });
}

function storeWorkloads() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(readWorkloads()));
    document.querySelector(".autosave").innerHTML = '<span class="save-dot"></span> SAVED ON THIS DEVICE';
  } catch {
    document.querySelector(".autosave").textContent = "LOCAL SAVE UNAVAILABLE";
  }
}

function loadWorkloads() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (!Array.isArray(data) || data.length === 0 || data.length > 10) return false;
    data.forEach((line, index) => workloadCard(migrateWorkloadModel(line), index, line.requiresReview === true));
    return true;
  } catch {
    return false;
  }
}

function calculate(silent = false) {
  const lines = readWorkloads();
  if (!lines.length) {
    if (!silent) showToast("Add at least one workload to get started.");
    return;
  }
  if ([...root.querySelectorAll('[data-field="requests"], [data-field="inputTokens"], [data-field="outputTokens"]')]
    .some((field) => field.value.trim() === "")) {
    if (!silent) showToast("Fill in requests and average input/output tokens for every workload.");
    return;
  }
  if (lines.some((line) => !line.requests || (!line.inputTokens && !line.outputTokens))) {
    if (!silent) showToast("Enter a positive request volume and at least one token count for each workload.");
    return;
  }
  if (lines.some((line) => line.requiresReview)) {
    if (!silent) setIntakeStatus("Review each inferred value and confirm the draft before calculating.", "error");
    return;
  }
  let results;
  try {
    results = lines.map((line) => COST_ENGINE.optimizeWorkload(MODEL_CATALOG, line));
  } catch (error) {
    console.error("Could not calculate workload costs.", error);
    return showToast("We couldn't calculate this estimate. Check the workload fields and try again.");
  }
  renderResults(results);
  storeWorkloads();
}

function renderResults(results) {
  const totals = results.reduce((sum, item) => {
    sum.current += item.originalCost;
    sum.optimized += item.optimized;
    sum.downgrade += item.downgrade;
    sum.caching += item.caching;
    sum.batchable += item.batchable;
    sum.routing += item.routing;
    sum.committedCapacity += item.committedCapacity;
    return sum;
  }, { current: 0, optimized: 0, downgrade: 0, caching: 0, batchable: 0, routing: 0, committedCapacity: 0 });
  const saved = Math.max(0, totals.current - totals.optimized);
  const resultsNode = document.getElementById("preview-results");
  document.getElementById("preview-empty").hidden = true;
  resultsNode.hidden = false;
  document.getElementById("current-spend").textContent = money(totals.current);
  document.getElementById("optimized-spend").innerHTML = `${money(totals.optimized)} <small>/ month optimized</small>`;
  document.getElementById("saving-percentage").textContent = `${totals.current ? Math.round(saved / totals.current * 100) : 0}% potential reduction`;
  document.getElementById("annual-savings").textContent = money(saved * 12);

  const levers = [
    ["Model downgrade", totals.downgrade],
    ["Prompt caching", totals.caching],
    ["Batch pricing", totals.batchable],
    ["Easy-request routing", totals.routing],
    ["Committed capacity", totals.committedCapacity]
  ];
  const maxLever = Math.max(1, ...levers.map(([, value]) => value));
  document.getElementById("savings-chart").innerHTML = levers.map(([label, value]) => `
    <div class="chart-row">
      <span class="chart-label">${label}</span>
      <span class="chart-track"><span class="chart-fill" style="display:block;width:${Math.max(value ? 2 : 0, value / maxLever * 100)}%"></span></span>
      <span class="chart-amount">${money(value)}</span>
    </div>`).join("");

  document.getElementById("line-results").innerHTML = results.map((item) => {
    const change = item.chosen.model === item.current.model
      ? "Keep current model"
      : `Try ${escapeHtml(item.chosen.model)}`;
    const reason = item.chosen.model === item.current.model
      ? (item.savings < 0.01 ? "No lower-cost catalog option meets the selected quality bar." : "Your current model remains the best match for the selected quality requirement.")
      : `${escapeHtml(item.chosen.model)} is the lowest-priced catalog option that meets the selected quality tier for this task.`;
    const options = item.options.map((option) => {
      const tradeoff = option.tier === 3 ? "highest capability · higher cost"
        : option.tier === 2 ? "balanced quality and cost"
          : "lowest cost · validate quality";
      const source = option.source;
      return `<a href="${escapeHtml(source)}" target="_blank" rel="noopener noreferrer">${escapeHtml(option.model)} ${money(COST_ENGINE.costPerMonth(option, item.line))}/mo · ${tierName(option.tier)} · ${tradeoff} ↗</a>`;
    }).join("<br>");
    return `<article class="result-line">
      <div class="result-line-top"><span>${escapeHtml(item.line.name)} · ${escapeHtml(item.current.model)}</span><span>${money(item.savings)} saved / mo</span></div>
      <div class="result-line-note">${change}. ${reason}</div>
      <div class="result-line-sub">Top options · price · tier · trade-off · source<br>${options}</div>
    </article>`;
  }).join("");

  const callout = document.getElementById("recommendation-callout");
  if (saved > 1000) {
    callout.className = "recommendation-callout high-savings";
    callout.innerHTML = `<strong>Meaningful savings potential.</strong> This estimate includes an assumed 20% committed-capacity discount on the post-optimization spend. Actual eligibility and terms must be confirmed with Meterline.`;
  } else if (saved < 50) {
    callout.className = "recommendation-callout low-savings";
    callout.innerHTML = `<strong>You're already in good shape.</strong> The estimate finds under ${money(50)}/month in savings. Don't switch models for a tiny theoretical win; keep an eye on official price changes instead.`;
  } else {
    callout.className = "recommendation-callout";
    callout.innerHTML = `<strong>A useful starting point, not a promise.</strong> Validate quality with your own evaluation set before changing production traffic.`;
  }
  resultsNode.dataset.share = JSON.stringify({ ...totals, saved, lines: results.map(({ line, current, chosen }) => ({ name: line.name, provider: current.provider, current: current.model, recommended: chosen.model, requests: line.requests })) });
}

function tierName(tier) { return tier === 3 ? "frontier" : tier === 2 ? "mid-tier" : "small"; }

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
}

function setIntakeStatus(message, state = "info") {
  const status = document.getElementById("intake-status");
  status.textContent = message;
  status.classList.toggle("is-error", state === "error");
  status.hidden = !message;
}

function extractedWorkloadToForm(workload, index) {
  const inferredFields = new Set(Array.isArray(workload.inferredFields) ? workload.inferredFields : []);
  const provider = PROVIDERS.includes(workload.provider) ? workload.provider : "OpenAI";
  if (provider !== workload.provider) inferredFields.add("provider");

  const model = MODEL_CATALOG.find((entry) => entry.provider === provider && entry.model === workload.model);
  if (!model) throw new Error("The AI returned a model that is not available for its provider.");

  for (const field of ["requestsPerMonth", "inputTokens", "outputTokens", "task", "quality", "repeatedPrefixPercent", "batchablePercent"]) {
    if (workload[field] === null || workload[field] === undefined) inferredFields.add(field);
  }
  const numeric = (value) => value === null || value === undefined ? null : numberField(value);
  return {
    name: workload.name || `Workload ${index + 1}`,
    provider,
    model: model.model,
    requests: numeric(workload.requestsPerMonth),
    inputTokens: numeric(workload.inputTokens),
    outputTokens: numeric(workload.outputTokens),
    task: workload.task || "chat",
    quality: workload.quality || "balanced",
    repeated: numberField(workload.repeatedPrefixPercent, 0),
    batchable: numberField(workload.batchablePercent, 0),
    inferredFields: [...inferredFields],
    requiresReview: true,
    modelNotice: workload.modelNotice || ""
  };
}

async function checkAIAvailability() {
  try {
    const response = await fetch("/api/health");
    if (!response.ok) throw new Error("AI server status is unavailable.");
    const status = await response.json();
    if (!status.aiEnabled) {
      setIntakeStatus("AI drafting is off until OPENAI_API_KEY is configured on the local server. Manual workload entry and deterministic estimates are ready.", "info");
    }
  } catch {
    setIntakeStatus("AI drafting service is unavailable. Start the local server to enable it; manual workload entry still works.", "info");
  }
}

function resetEstimateForReview() {
  clearTimeout(calculateTimer);
  document.getElementById("preview-results").dataset.share = "";
  document.getElementById("preview-results").hidden = true;
  document.getElementById("preview-empty").hidden = false;
}

async function draftWorkloadsWithAI() {
  const descriptionField = document.getElementById("workload-description");
  const description = descriptionField.value.trim();
  const button = document.getElementById("parse-description");
  if (description.length < 20) {
    setIntakeStatus("Add at least 20 characters describing the workloads, or enter them directly in the manual form.", "error");
    descriptionField.focus();
    return;
  }

  button.disabled = true;
  const originalLabel = button.innerHTML;
  button.textContent = "Drafting…";
  setIntakeStatus("Sending the description to the local AI endpoint. Your existing workload lines are unchanged until a valid draft is ready.");
  try {
    const response = await fetch("/api/workloads/parse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ description })
    });
    let result;
    try {
      result = await response.json();
    } catch {
      throw new Error("The local AI endpoint returned an invalid response. Your manual workload form is unchanged.");
    }
    if (!response.ok) throw new Error(result.message || "AI drafting failed. Use the manual form below.");
    if (!Array.isArray(result.workloads) || result.workloads.length === 0 || result.workloads.length > 5) {
      throw new Error("No valid workload lines were found. Your manual workload form is unchanged.");
    }

    const draft = result.workloads.map(extractedWorkloadToForm);
    clearTimeout(calculateTimer);
    root.replaceChildren();
    draft.forEach((line, index) => workloadCard(line, index, true));
    resetEstimateForReview();
    storeWorkloads();
    setIntakeStatus("Draft ready. Review the INFERRED labels, fill any blank request/token counts, then confirm each line before calculating.", "info");
    root.scrollIntoView({ behavior: "smooth", block: "center" });
  } catch (error) {
    console.error("Could not draft workloads with AI.", error);
    const message = error instanceof TypeError
      ? "Could not reach the local AI service. Start it with npm start, or use the manual form below."
      : error.message;
    setIntakeStatus(`${message} Your description and manual form are still available.`, "error");
  } finally {
    button.disabled = false;
    button.innerHTML = originalLabel;
  }
}

function shareReport() {
  const data = document.getElementById("preview-results").dataset.share;
  if (!data) return showToast("Calculate your estimate before sharing it.");
  const report = JSON.parse(data);
  const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(report))));
  const url = new URL(location.href);
  url.searchParams.set("report", encoded);
  url.hash = "optimizer";
  if (!navigator.clipboard || !navigator.clipboard.writeText) {
    showToast("Copy isn't available in this browser. You can copy the share URL from the address bar.");
    history.replaceState(null, "", url);
    return;
  }
  navigator.clipboard.writeText(url.toString()).then(
    () => showToast("Private details excluded. Share link copied."),
    () => showToast("Your browser couldn't copy the link. Copy it from the address bar.")
  );
  history.replaceState(null, "", url);
}

function loadSharedReport() {
  const encoded = new URLSearchParams(location.search).get("report");
  if (!encoded) return false;
  try {
    const report = JSON.parse(decodeURIComponent(escape(atob(encoded))));
    if (!Array.isArray(report.lines) || !Number.isFinite(report.saved)) return false;
    document.getElementById("preview-empty").hidden = true;
    document.getElementById("preview-results").hidden = false;
    document.getElementById("current-spend").textContent = money(report.current);
    document.getElementById("optimized-spend").innerHTML = `${money(report.optimized)} <small>/ month optimized</small>`;
    document.getElementById("saving-percentage").textContent = `${report.current ? Math.round(report.saved / report.current * 100) : 0}% potential reduction`;
    document.getElementById("annual-savings").textContent = money(report.saved * 12);
    document.getElementById("savings-chart").innerHTML = [
      ["Model downgrade", report.downgrade], ["Prompt caching", report.caching],
      ["Batch pricing", report.batchable], ["Easy-request routing", report.routing],
      ["Committed capacity", report.committedCapacity]
    ].map(([label, amount]) => `<div class="chart-row"><span class="chart-label">${label}</span><span class="chart-track"><span class="chart-fill" style="display:block;width:${Math.max(2, amount / Math.max(1, report.saved) * 100)}%"></span></span><span class="chart-amount">${money(amount)}</span></div>`).join("");
    document.getElementById("line-results").innerHTML = report.lines.map((line) => `<article class="result-line"><div class="result-line-top"><span>${escapeHtml(line.name)} · ${escapeHtml(line.current)}</span><span>${escapeHtml(line.recommended)}</span></div><div class="result-line-note">${INDIA_LOCALE.formatIndianCount(Number(line.requests))} requests/month · public, share-safe estimate.</div></article>`).join("");
    const callout = document.getElementById("recommendation-callout");
    callout.className = "recommendation-callout";
    callout.textContent = "Shared report: this view contains workload volume and savings only. It does not contain email or company details.";
    document.querySelector(".preview-panel").scrollIntoView({ block: "center" });
    return true;
  } catch {
    history.replaceState(null, "", location.pathname + location.hash);
    return false;
  }
}

document.getElementById("add-workload").addEventListener("click", () => {
  if (root.children.length >= 5) return showToast("This demo supports up to five workloads at a time.");
  workloadCard(defaultWorkload(), root.children.length);
  storeWorkloads();
});
root.addEventListener("click", (event) => {
  const review = event.target.closest(".review-draft");
  if (review) {
    const card = review.closest(".workload-card");
    card.dataset.requiresReview = "false";
    card.querySelector(".inferred-badge").textContent = "✳ REVIEWED";
    review.remove();
    storeWorkloads();
    setIntakeStatus("Draft reviewed. Select Calculate estimate when you’re ready to calculate.", "info");
    return;
  }
  const remove = event.target.closest(".remove-workload");
  if (!remove) return;
  if (root.children.length === 1) return showToast("Keep at least one workload in your estimate.");
  remove.closest(".workload-card").remove();
  refreshIndexes();
  storeWorkloads();
});
root.addEventListener("input", (event) => {
  const target = event.target;
  const card = target.closest(".workload-card");
  if (target.matches('[data-field="provider"]') && card) {
    const modelSelect = card.querySelector('[data-field="model"]');
    const defaultModel = MODEL_CATALOG.find((model) => model.provider === target.value);
    modelSelect.innerHTML = modelOptions(target.value, defaultModel.model);
    setFieldInferred(card, "provider", false);
    setFieldInferred(card, "model", true);
  }
  if (target.matches('[data-field="model"]') && card) {
    setFieldInferred(card, "model", false);
  }
  if (target.dataset.field && card && target.dataset.field !== "provider" && target.dataset.field !== "model") {
    setFieldInferred(card, target.dataset.field, false);
  }
  if (target.matches('[data-field="provider"], [data-field="model"]') && card) {
    card.querySelector(".model-warning")?.remove();
  }
  if (target.type === "range") target.parentElement.querySelector("output").value = `${target.value}%`;
  storeWorkloads();
  clearTimeout(calculateTimer);
  calculateTimer = setTimeout(() => calculate(true), 250);
});
document.getElementById("calculate").addEventListener("click", calculate);
document.getElementById("workload-description").addEventListener("input", (event) => {
  document.getElementById("char-count").textContent = `${event.target.value.length} / 1200`;
});
document.getElementById("parse-description").addEventListener("click", draftWorkloadsWithAI);
document.getElementById("share-report").addEventListener("click", shareReport);

if (!loadWorkloads()) workloadCard(defaultWorkload(), 0);
loadSharedReport();
checkAIAvailability();
const hasUnreviewedDraft = [...root.children].some((card) => card.dataset.requiresReview === "true");
if (!hasUnreviewedDraft) {
  if ("requestIdleCallback" in window) requestIdleCallback(() => calculate(true));
  else setTimeout(() => calculate(true), 0);
}
