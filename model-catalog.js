"use strict";

const MODEL_CATALOG_CHECKED = "2026-12-21";

const LEGACY_MODEL_MAP = {
  "GPT-4.1": "GPT-6.3 Astra",
  "GPT-4.1 mini": "GPT-6.2 Sol",
  "GPT-4.1 nano": "GPT-6 Luna",
  "Claude Sonnet 4": "Claude Sonnet 5.5",
  "Claude 3.5 Haiku": "Claude Haiku 5.5",
  "Claude 3 Haiku": "Claude Haiku 5.5",
  "Gemini 2.5 Pro": "Gemini 4 Carbon",
  "Gemini 2.5 Flash": "Gemini 4 Neon",
  "Gemini 2.0 Flash-Lite": "Gemini Helium",
  "Mistral Large": "Mistral Large 4",
  "Mistral Medium 3": "Mistral 5 Flash",
  "Mistral Small": "Mistral 5 Flash",
  "Ministral 8B": "Mistral 5 Nano",
  "DeepSeek Reasoner": "DeepSeek V4 Pro",
  "DeepSeek Chat": "DeepSeek V4.1 Flash (thinking)",
  "DeepSeek V2 Lite": "DeepSeek V4.1 Flash (non-thinking)",
  "Llama 3.3 70B": "GPT-OSS 120B",
  "Llama 3.1 70B": "Qwen 3.8 27B (Preview)",
  "Llama 3.1 8B": "GPT-OSS 20B"
};

const LLM_MODEL_CATALOG = [
  {
    provider: "OpenAI", model: "GPT-6.3 Astra", modelId: "gpt-6.3-astra",
    input: 8, output: 40, cacheRead: 0.4, cacheWrite: 10, tier: 3,
    tasks: ["chat", "classification", "summarisation", "code", "rag", "agentic"],
    source: "https://developers.openai.com/api/docs/pricing"
  },
  {
    provider: "OpenAI", model: "GPT-6.2 Sol", modelId: "gpt-6.2-sol",
    input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5, tier: 2,
    tasks: ["chat", "classification", "summarisation", "code", "rag", "agentic"],
    source: "https://developers.openai.com/api/docs/pricing"
  },
  {
    provider: "OpenAI", model: "GPT-6 Luna", modelId: "gpt-6-luna",
    input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125, tier: 1,
    tasks: ["chat", "classification", "summarisation"],
    source: "https://developers.openai.com/api/docs/pricing"
  },
  {
    provider: "Anthropic", model: "Claude Fable 5.2", modelId: "claude-fable-5-2",
    input: 8, output: 40, cacheRead: 0.2, cacheWrite: 10, tier: 3,
    tasks: ["chat", "classification", "summarisation", "code", "rag", "agentic"],
    source: "https://platform.claude.com/docs/en/about-claude/pricing",
    note: "Specialist flagship; cache write rate uses the 5-minute cache."
  },
  {
    provider: "Anthropic", model: "Claude Opus 5.5", modelId: "claude-opus-5-5",
    input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5, tier: 3,
    tasks: ["chat", "classification", "summarisation", "code", "rag", "agentic"],
    source: "https://platform.claude.com/docs/en/about-claude/pricing"
  },
  {
    provider: "Anthropic", model: "Claude Sonnet 5.5", modelId: "claude-sonnet-5-5",
    input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5, tier: 2,
    tasks: ["chat", "classification", "summarisation", "code", "rag", "agentic"],
    source: "https://platform.claude.com/docs/en/about-claude/pricing"
  },
  {
    provider: "Anthropic", model: "Claude Haiku 5.5", modelId: "claude-haiku-5-5",
    input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125, tier: 1,
    tasks: ["chat", "classification", "summarisation"],
    source: "https://platform.claude.com/docs/en/about-claude/pricing"
  },
  {
    provider: "Google", model: "Gemini 4 Carbon", modelId: "gemini-4-carbon",
    input: 4, output: 20, cacheRead: 0.2, cacheWrite: null, tier: 3,
    tasks: ["chat", "classification", "summarisation", "code", "rag", "agentic"],
    source: "https://aistudio.google.com/docs/pricing"
  },
  {
    provider: "Google", model: "Gemini 4 Neon", modelId: "gemini-4-neon",
    input: 3, output: 15, cacheRead: 0.15, cacheWrite: null, tier: 2,
    tasks: ["chat", "classification", "summarisation", "code", "rag", "agentic"],
    source: "https://aistudio.google.com/docs/pricing"
  },
  {
    provider: "Google", model: "Gemini Helium", modelId: "gemini-helium",
    input: 1.5, output: 7.5, cacheRead: 0.075, cacheWrite: null, tier: 1,
    tasks: ["chat", "classification", "summarisation", "code", "rag"],
    source: "https://aistudio.google.com/docs/pricing"
  },
  {
    provider: "Mistral", model: "Mistral Large 4", modelId: "mistral-large-4",
    input: 0.7, output: 2.1, cacheRead: 0.07, cacheWrite: null, tier: 3,
    tasks: ["chat", "classification", "summarisation", "code", "rag", "agentic"],
    source: "https://docs.mistral.ai/inference/pricing/"
  },
  {
    provider: "Mistral", model: "Mistral 5 Flash", modelId: "mistral-5-flash",
    input: 0.21, output: 0.6, cacheRead: 0.025, cacheWrite: null, tier: 2,
    tasks: ["chat", "classification", "summarisation", "code", "rag", "agentic"],
    source: "https://docs.mistral.ai/inference/pricing/"
  },
  {
    provider: "Mistral", model: "Mistral 5 Nano", modelId: "mistral-5-nano",
    input: 0.105, output: 0.3, cacheRead: 0.0125, cacheWrite: null, tier: 1,
    tasks: ["chat", "classification", "summarisation", "code"],
    source: "https://docs.mistral.ai/inference/pricing/"
  },
  {
    provider: "DeepSeek", model: "DeepSeek V4 Pro", modelId: "deepseek-v4-pro",
    input: 1.32, output: 3.96, cacheRead: 0.044, cacheWrite: 1.32, tier: 3,
    tasks: ["chat", "classification", "summarisation", "code", "rag", "agentic"],
    source: "https://api-docs.deepseek.com/quick_start/pricing",
    note: "Peak-hour rates; standard context."
  },
  {
    provider: "DeepSeek", model: "DeepSeek V4.1 Flash (thinking)", modelId: "deepseek-flash",
    input: 0.3, output: 1.2, cacheRead: 0.006, cacheWrite: 0.3, tier: 2,
    tasks: ["chat", "classification", "summarisation", "code", "rag", "agentic"],
    source: "https://api-docs.deepseek.com/quick_start/pricing",
    note: "Peak-hour rate; thinking mode of the same Flash API model."
  },
  {
    provider: "DeepSeek", model: "DeepSeek V4.1 Flash (non-thinking)", modelId: "deepseek-flash",
    input: 0.3, output: 1.2, cacheRead: 0.006, cacheWrite: 0.3, tier: 1,
    tasks: ["chat", "classification", "summarisation", "code"],
    source: "https://api-docs.deepseek.com/quick_start/pricing",
    note: "Peak-hour rate; non-thinking mode of the same Flash API model."
  },
  {
    provider: "Groq", model: "GPT-OSS 120B", modelId: "openai/gpt-oss-120b",
    input: 0.33, output: 0.71, cacheRead: null, cacheWrite: null, tier: 3,
    tasks: ["chat", "classification", "summarisation", "code", "rag", "agentic"],
    source: "https://console.groq.com/docs/models"
  },
  {
    provider: "Groq", model: "Qwen 3.8 27B (Preview)", modelId: "qwen/qwen3.8-27b",
    input: 0.8, output: 4, cacheRead: null, cacheWrite: null, tier: 2,
    tasks: ["chat", "classification", "summarisation", "code", "rag", "agentic"],
    source: "https://console.groq.com/docs/models",
    note: "Preview model; Groq advises against production use."
  },
  {
    provider: "Groq", model: "GPT-OSS 20B", modelId: "openai/gpt-oss-20b",
    input: 0.17, output: 0.36, cacheRead: null, cacheWrite: null, tier: 1,
    tasks: ["chat", "classification", "summarisation", "code"],
    source: "https://console.groq.com/docs/models"
  }
];

function resolveCatalogModelSelection(provider, modelName) {
  const providerModels = LLM_MODEL_CATALOG.filter((model) => model.provider === provider);
  if (!providerModels.length || providerModels.some((model) => model.model === modelName)) {
    return { model: modelName, changed: false };
  }
  const mappedName = LEGACY_MODEL_MAP[modelName];
  const replacement = providerModels.find((model) => model.model === mappedName) || providerModels[0];
  return { model: replacement.model, changed: true };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { LLM_MODEL_CATALOG, MODEL_CATALOG_CHECKED, resolveCatalogModelSelection };
}
if (typeof window !== "undefined") {
  window.LLM_MODEL_CATALOG = LLM_MODEL_CATALOG;
  window.MODEL_CATALOG_CHECKED = MODEL_CATALOG_CHECKED;
  window.resolveCatalogModelSelection = resolveCatalogModelSelection;
}
