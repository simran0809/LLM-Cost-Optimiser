"use strict";

const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { LLM_MODEL_CATALOG } = require("./model-catalog.js");

const HOST = "127.0.0.1";
const PORT = Number(process.env.PORT) || 4173;
const MAX_DESCRIPTION_CHARS = 1200;
const MAX_REQUEST_BYTES = 16 * 1024;
const MAX_WORKLOADS = 5;
const MAX_INPUT_TOKENS = 12000;
const MAX_OUTPUT_TOKENS = 2500;
const DAILY_SPEND_LIMIT_USD = 5;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_REQUESTS = 10;
const REQUEST_TIMEOUT_MS = 15 * 1000;
const BUDGET_FILE = path.join(__dirname, ".llm-runtime", "budget.json");
const PROVIDERS = ["OpenAI", "Anthropic", "Google", "Mistral", "DeepSeek", "Groq"];
const TASKS = ["chat", "classification", "summarisation", "code", "rag", "agentic"];
const QUALITIES = ["frontier", "balanced", "cheap"];
const INFERRED_FIELDS = [
  "name", "provider", "model", "requestsPerMonth", "inputTokens",
  "outputTokens", "task", "quality", "repeatedPrefixPercent", "batchablePercent"
];

const WORKLOAD_SCHEMA = {
  type: "object",
  required: ["workloads"],
  additionalProperties: false,
  properties: {
    workloads: {
      type: "array",
      maxItems: MAX_WORKLOADS,
      items: {
        type: "object",
        required: [
          "name", "provider", "model", "requestsPerMonth", "inputTokens",
          "outputTokens", "task", "quality", "repeatedPrefixPercent",
          "batchablePercent", "inferredFields"
        ],
        additionalProperties: false,
        properties: {
          name: { type: ["string", "null"], maxLength: 60 },
          provider: { type: ["string", "null"], enum: [...PROVIDERS, null] },
          model: {
            type: ["string", "null"],
            enum: [...new Set(LLM_MODEL_CATALOG.map((model) => model.model)), null]
          },
          requestsPerMonth: { type: ["integer", "null"], minimum: 0 },
          inputTokens: { type: ["integer", "null"], minimum: 0 },
          outputTokens: { type: ["integer", "null"], minimum: 0 },
          task: { type: ["string", "null"], enum: [...TASKS, null] },
          quality: { type: ["string", "null"], enum: [...QUALITIES, null] },
          repeatedPrefixPercent: { type: ["number", "null"], minimum: 0, maximum: 100 },
          batchablePercent: { type: ["number", "null"], minimum: 0, maximum: 100 },
          inferredFields: {
            type: "array",
            maxItems: INFERRED_FIELDS.length,
            items: { type: "string", enum: INFERRED_FIELDS }
          }
        }
      }
    }
  }
};

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function extractPromptBlock(markdown, heading) {
  const headingIndex = markdown.indexOf(`## ${heading}`);
  const fenceStart = markdown.indexOf("```text", headingIndex);
  const contentStart = fenceStart < 0 ? -1 : markdown.indexOf("\n", fenceStart) + 1;
  const fenceEnd = contentStart < 0 ? -1 : markdown.indexOf("```", contentStart);
  if (headingIndex < 0 || fenceStart < 0 || contentStart < 0 || fenceEnd < 0) {
    throw new Error(`Could not load the "${heading}" prompt from PROMPTS.md.`);
  }
  return markdown.slice(contentStart, fenceEnd).trim();
}

function loadPrompts() {
  const markdown = fs.readFileSync(path.join(__dirname, "PROMPTS.md"), "utf8");
  return {
    system: extractPromptBlock(markdown, "System prompt"),
    userTemplate: extractPromptBlock(markdown, "User prompt template")
  };
}

const PROMPTS = loadPrompts();

function buildUserPrompt(description) {
  const catalogue = LLM_MODEL_CATALOG
    .map((model) => `${model.provider}: ${model.model} (API ID: ${model.modelId})`)
    .join("\n");
  return PROMPTS.userTemplate
    .replace("{{modelCatalogue}}", catalogue)
    .replace("{{descriptionJson}}", JSON.stringify(description));
}

function matchesType(value, type) {
  if (type === "null") return value === null;
  if (type === "array") return Array.isArray(value);
  if (type === "object") return value !== null && typeof value === "object" && !Array.isArray(value);
  if (type === "integer") return Number.isInteger(value);
  if (type === "number") return typeof value === "number" && Number.isFinite(value);
  if (type === "string") return typeof value === "string";
  if (type === "boolean") return typeof value === "boolean";
  return false;
}

function validateAgainstSchema(value, schema, location = "$", errors = []) {
  const types = Array.isArray(schema.type) ? schema.type : [schema.type];
  if (!types.some((type) => matchesType(value, type))) {
    errors.push(`${location} must be ${types.join(" or ")}`);
    return errors;
  }

  if (schema.enum && !schema.enum.some((allowed) => allowed === value)) {
    errors.push(`${location} is not an allowed value`);
  }

  if (typeof value === "string" && schema.maxLength !== undefined && value.length > schema.maxLength) {
    errors.push(`${location} exceeds ${schema.maxLength} characters`);
  }

  if (typeof value === "number") {
    if (schema.minimum !== undefined && value < schema.minimum) errors.push(`${location} is below its minimum`);
    if (schema.maximum !== undefined && value > schema.maximum) errors.push(`${location} exceeds its maximum`);
  }

  if (Array.isArray(value)) {
    if (schema.maxItems !== undefined && value.length > schema.maxItems) {
      errors.push(`${location} contains too many items`);
    }
    if (schema.items) {
      value.forEach((item, index) => validateAgainstSchema(item, schema.items, `${location}[${index}]`, errors));
    }
  }

  if (matchesType(value, "object")) {
    for (const key of schema.required || []) {
      if (!Object.prototype.hasOwnProperty.call(value, key)) errors.push(`${location}.${key} is required`);
    }
    if (schema.additionalProperties === false) {
      for (const key of Object.keys(value)) {
        if (!Object.prototype.hasOwnProperty.call(schema.properties, key)) {
          errors.push(`${location}.${key} is not allowed`);
        }
      }
    }
    for (const [key, propertySchema] of Object.entries(schema.properties || {})) {
      if (Object.prototype.hasOwnProperty.call(value, key)) {
        validateAgainstSchema(value[key], propertySchema, `${location}.${key}`, errors);
      }
    }
  }

  return errors;
}

function validateWorkloadOutput(value) {
  const errors = validateAgainstSchema(value, WORKLOAD_SCHEMA);
  if (errors.length) throw new Error(`Structured response failed schema validation: ${errors.join("; ")}`);

  for (const [index, workload] of value.workloads.entries()) {
    if (workload.provider === null && workload.model !== null) {
      throw new Error(`Workload ${index + 1} has a model but no provider.`);
    }
    if (workload.model !== null) {
      const selectedModel = LLM_MODEL_CATALOG.find((model) => model.model === workload.model);
      if (!selectedModel || selectedModel.provider !== workload.provider) {
        throw new Error(`Workload ${index + 1} has a model that does not match its provider.`);
      }
    }
  }
  return value;
}

function defaultModelForProvider(provider) {
  return LLM_MODEL_CATALOG.find((model) => model.provider === provider && model.tier === 2) ||
    LLM_MODEL_CATALOG.find((model) => model.provider === provider);
}

function normalizeWorkloads(parsed) {
  return parsed.workloads.map((workload, index) => {
    const inferred = new Set(workload.inferredFields);
    const notes = [];
    let provider = workload.provider;
    if (provider === null) {
      provider = "OpenAI";
      inferred.add("provider");
      notes.push("Provider was not stated; OpenAI is a draft default.");
    }

    let model = workload.model;
    if (model === null) {
      model = defaultModelForProvider(provider).model;
      inferred.add("model");
      notes.push("Model was not stated; a mid-tier catalogue model is selected as a draft default.");
    }

    let name = workload.name && workload.name.trim();
    if (!name) {
      name = `Workload ${index + 1}`;
      inferred.add("name");
    }

    for (const field of [
      "requestsPerMonth", "inputTokens", "outputTokens", "task", "quality",
      "repeatedPrefixPercent", "batchablePercent"
    ]) {
      if (workload[field] === null) inferred.add(field);
    }

    const snapPercent = (field) => {
      const value = workload[field];
      if (value === null) return 0;
      const rounded = Math.round(value / 5) * 5;
      if (rounded !== value) inferred.add(field);
      return rounded;
    };

    return {
      name,
      provider,
      model,
      requestsPerMonth: workload.requestsPerMonth,
      inputTokens: workload.inputTokens,
      outputTokens: workload.outputTokens,
      task: workload.task || "chat",
      quality: workload.quality || "balanced",
      repeatedPrefixPercent: snapPercent("repeatedPrefixPercent"),
      batchablePercent: snapPercent("batchablePercent"),
      inferredFields: [...inferred],
      modelNotice: notes.join(" ")
    };
  });
}

function extractResponseText(response) {
  if (typeof response.output_text === "string") return response.output_text;
  for (const item of response.output || []) {
    const textContent = (item.content || []).find((part) => part.type === "output_text");
    if (textContent && typeof textContent.text === "string") return textContent.text;
  }
  throw new Error("The LLM response did not contain structured output text.");
}

function calculateCostUsd(model, inputTokens, outputTokens, cachedInputTokens = 0) {
  const cached = model.cacheRead === null
    ? 0
    : Math.min(inputTokens, Math.max(0, cachedInputTokens));
  const inputCost = (inputTokens - cached) * model.input + cached * (model.cacheRead ?? model.input);
  return (inputCost + outputTokens * model.output) / 1_000_000;
}

function readDailyBudget(filePath) {
  const today = new Date().toISOString().slice(0, 10);
  let budget;
  try {
    budget = JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    budget = { day: today, spent: 0, reserved: 0 };
  }
  if (budget.day !== today) budget = { day: today, spent: 0, reserved: 0 };
  if (!Number.isFinite(budget.spent) || !Number.isFinite(budget.reserved) ||
      budget.spent < 0 || budget.reserved < 0) {
    throw new Error("The saved daily AI budget is invalid.");
  }
  return budget;
}

function writeDailyBudget(filePath, budget) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const temporaryPath = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(temporaryPath, JSON.stringify(budget), { mode: 0o600 });
  fs.renameSync(temporaryPath, filePath);
}

function reserveBudget(filePath, model) {
  const worstCase = calculateCostUsd(model, MAX_INPUT_TOKENS, MAX_OUTPUT_TOKENS);
  const reservation = Math.max(0.01, worstCase * 3);
  const budget = readDailyBudget(filePath);
  if (budget.spent + budget.reserved + reservation > DAILY_SPEND_LIMIT_USD) {
    throw new HttpError(429, "The local server's $5 daily AI budget is used up. Continue with the manual form.");
  }
  budget.reserved += reservation;
  writeDailyBudget(filePath, budget);
  return reservation;
}

function settleBudget(filePath, reservation, actualCost) {
  const budget = readDailyBudget(filePath);
  budget.reserved = Math.max(0, budget.reserved - reservation);
  budget.spent += actualCost;
  writeDailyBudget(filePath, budget);
}

function checkRateLimit(store, address) {
  const now = Date.now();
  const entry = store.get(address);
  if (!entry || now - entry.startedAt >= RATE_LIMIT_WINDOW_MS) {
    store.set(address, { startedAt: now, count: 1 });
    return true;
  }
  if (entry.count >= RATE_LIMIT_REQUESTS) return false;
  entry.count += 1;
  return true;
}

async function readJsonRequest(req) {
  const contentLength = Number(req.headers["content-length"]);
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
    req.resume();
    throw new HttpError(413, "Request too large. Use the manual form below.");
  }
  const chunks = [];
  let size = 0;
  let tooLarge = false;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_REQUEST_BYTES) {
      tooLarge = true;
    } else if (!tooLarge) {
      chunks.push(chunk);
    }
  }
  if (tooLarge) throw new HttpError(413, "Request too large. Use the manual form below.");
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new HttpError(400, "Invalid request data. The manual form is still available.");
  }
}

function sendJson(res, status, value) {
  const body = JSON.stringify(value);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(body);
}

async function parseDescription(req, options) {
  if (!options.apiKey) {
    req.resume();
    throw new HttpError(503, "AI drafting is off: configure OPENAI_API_KEY on the local server, or continue with the manual form.");
  }
  const request = await readJsonRequest(req);
  if (!request || typeof request.description !== "string") {
    throw new HttpError(400, "Enter a description before drafting. The manual form is still available.");
  }
  const description = request.description.trim();
  if (description.length < 20) {
    throw new HttpError(400, "Add at least 20 characters of workload detail, or use the manual form.");
  }
  if (description.length > MAX_DESCRIPTION_CHARS) {
    throw new HttpError(413, "Description is limited to 1,200 characters. The manual form is still available.");
  }
  if (!checkRateLimit(options.rateLimits, req.socket.remoteAddress || "unknown")) {
    throw new HttpError(429, "Too many AI draft requests. Wait a minute or use the manual form.");
  }

  const model = LLM_MODEL_CATALOG.find((entry) => entry.provider === "OpenAI" && entry.modelId === options.modelId);
  if (!model) throw new HttpError(503, "The configured OpenAI model has no verified catalogue rate. Use the manual form.");

  let reservation;
  try {
    reservation = reserveBudget(options.budgetFile, model);
  } catch (error) {
    if (error instanceof HttpError) throw error;
    console.error("Could not reserve the daily AI budget:", error.message);
    throw new HttpError(503, "AI drafting is unavailable because its local spend limit could not be checked. Use the manual form.");
  }

  let settled = false;
  try {
    const response = await options.fetchImpl("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${options.apiKey}`,
        "Content-Type": "application/json"
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      body: JSON.stringify({
        model: options.modelId,
        input: [
          { role: "system", content: [{ type: "input_text", text: PROMPTS.system }] },
          { role: "user", content: [{ type: "input_text", text: buildUserPrompt(description) }] }
        ],
        text: {
          format: {
            type: "json_schema",
            name: "workload_draft",
            strict: true,
            schema: WORKLOAD_SCHEMA
          }
        },
        max_output_tokens: MAX_OUTPUT_TOKENS
      })
    });

    if (!response.ok) {
      settleBudget(options.budgetFile, reservation, reservation);
      settled = true;
      if (response.status === 429) {
        throw new HttpError(503, "The AI provider is temporarily busy or rate-limited. Use the manual form and try again later.");
      }
      throw new HttpError(502, "The AI provider could not draft these workloads. Your description and manual form are unchanged.");
    }

    const providerResponse = await response.json();
    const usage = providerResponse.usage;
    if (!usage || !Number.isFinite(usage.input_tokens) || !Number.isFinite(usage.output_tokens)) {
      settleBudget(options.budgetFile, reservation, reservation);
      settled = true;
      throw new Error("The provider response did not include valid token usage.");
    }
    const cachedTokens = usage.input_tokens_details && Number.isFinite(usage.input_tokens_details.cached_tokens)
      ? usage.input_tokens_details.cached_tokens
      : 0;
    const actualCost = calculateCostUsd(model, usage.input_tokens, usage.output_tokens, cachedTokens);
    settleBudget(options.budgetFile, reservation, actualCost);
    settled = true;

    let parsed;
    try {
      parsed = JSON.parse(extractResponseText(providerResponse));
    } catch (error) {
      throw new Error(`Could not parse the structured response: ${error.message}`);
    }
    validateWorkloadOutput(parsed);
    return normalizeWorkloads(parsed);
  } catch (error) {
    if (!settled) {
      try {
        settleBudget(options.budgetFile, reservation, reservation);
        settled = true;
      } catch (budgetError) {
        console.error("Could not settle the daily AI budget:", budgetError.message);
      }
    }
    if (error instanceof HttpError) throw error;
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      throw new HttpError(504, "AI drafting timed out. Your description and manual form are unchanged; try again or enter workloads manually.");
    }
    console.error("AI workload drafting failed:", error.message);
    throw new HttpError(502, "AI returned invalid workload data. Your description and manual form are unchanged; enter the workload manually.");
  }
}

const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2"
};

function serveStatic(req, res, pathname) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    return sendJson(res, 400, { message: "Invalid URL path." });
  }
  const relativePath = decodedPath === "/" ? "index.html" : decodedPath.replace(/^\/+/, "");
  const filePath = path.resolve(__dirname, relativePath);
  const relative = path.relative(__dirname, filePath);
  if (relative.startsWith("..") || path.isAbsolute(relative) ||
      relative.split(path.sep).some((part) => part.startsWith("."))) {
    res.writeHead(404);
    return res.end("Not found");
  }
  let stats;
  try {
    stats = fs.statSync(filePath);
  } catch {
    res.writeHead(404);
    return res.end("Not found");
  }
  if (!stats.isFile()) {
    res.writeHead(404);
    return res.end("Not found");
  }
  res.writeHead(200, {
    "Content-Type": MIME_TYPES[path.extname(filePath).toLowerCase()] || "application/octet-stream",
    "Content-Length": stats.size,
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff"
  });
  if (req.method === "HEAD") return res.end();
  fs.createReadStream(filePath).pipe(res);
}

function createRequestHandler(config = {}) {
  const options = {
    apiKey: Object.prototype.hasOwnProperty.call(config, "apiKey")
      ? config.apiKey
      : process.env.OPENAI_API_KEY,
    modelId: config.modelId || process.env.OPENAI_MODEL || "gpt-6-luna",
    fetchImpl: config.fetchImpl || fetch,
    budgetFile: config.budgetFile || BUDGET_FILE,
    rateLimits: config.rateLimits || new Map()
  };

  return async (req, res) => {
    const url = new URL(req.url, `http://${HOST}`);
    if (url.pathname === "/api/health" && req.method === "GET") {
      return sendJson(res, 200, {
        aiEnabled: Boolean(options.apiKey) &&
          LLM_MODEL_CATALOG.some((model) => model.provider === "OpenAI" && model.modelId === options.modelId)
      });
    }
    if (url.pathname === "/api/workloads/parse") {
      if (req.method !== "POST") {
        res.setHeader("Allow", "POST");
        return sendJson(res, 405, { message: "Use POST to draft workloads." });
      }
      try {
        const workloads = await parseDescription(req, options);
        return sendJson(res, 200, { workloads });
      } catch (error) {
        const status = error instanceof HttpError ? error.status : 500;
        if (!(error instanceof HttpError)) {
          console.error("Workload API request failed:", error.message);
        }
        return sendJson(res, status, {
          message: error instanceof HttpError
            ? error.message
            : "AI drafting failed. Your description and manual form are unchanged; enter the workload manually.",
          manualFallback: true
        });
      }
    }
    if (url.pathname.startsWith("/api/")) return sendJson(res, 404, { message: "API endpoint not found." });
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.setHeader("Allow", "GET, HEAD");
      return sendJson(res, 405, { message: "Method not allowed." });
    }
    return serveStatic(req, res, url.pathname);
  };
}

function createServer(config = {}) {
  return http.createServer(createRequestHandler(config));
}

if (require.main === module) {
  const server = createServer();
  server.requestTimeout = REQUEST_TIMEOUT_MS + 5000;
  server.listen(PORT, HOST, () => {
    const hasApiKey = Boolean(process.env.OPENAI_API_KEY);
    console.log(`LLM Cost Optimiser available at http://localhost:${PORT}`);
    console.log(hasApiKey
      ? `AI workload drafting enabled with ${process.env.OPENAI_MODEL || "gpt-6-luna"}.`
      : "AI workload drafting is off. Set OPENAI_API_KEY to enable it; manual entry remains available.");
  });
}

module.exports = {
  WORKLOAD_SCHEMA,
  buildUserPrompt,
  calculateCostUsd,
  createRequestHandler,
  createServer,
  normalizeWorkloads,
  validateAgainstSchema,
  validateWorkloadOutput
};
