"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { LLM_MODEL_CATALOG, MODEL_CATALOG_CHECKED, resolveCatalogModelSelection } = require("../model-catalog.js");

const providers = ["OpenAI", "Anthropic", "Google", "Mistral", "DeepSeek", "Groq"];

test("catalogue includes flagship, mid-tier, and smallest choices for each required provider", () => {
  for (const provider of providers) {
    const models = LLM_MODEL_CATALOG.filter((model) => model.provider === provider);
    assert.deepEqual(
      [...new Set(models.map((model) => model.tier))].sort(),
      [1, 2, 3],
      `${provider} should have all three tier choices`
    );
  }
});

test("catalogue entries contain usable model IDs, prices, task tags, and official sources", () => {
  assert.ok(LLM_MODEL_CATALOG.length >= 18);
  for (const model of LLM_MODEL_CATALOG) {
    assert.ok(model.modelId, `${model.model} should have a provider model ID`);
    assert.ok(Number.isFinite(model.input) && model.input >= 0);
    assert.ok(Number.isFinite(model.output) && model.output >= 0);
    assert.ok(Array.isArray(model.tasks) && model.tasks.length > 0);
    assert.match(model.source, /^https:\/\/.+/);
  }
  assert.equal(MODEL_CATALOG_CHECKED, "2026-12-21");
});

test("catalogue discloses DeepSeek's mode variant and Groq's preview model", () => {
  const deepSeekFlash = LLM_MODEL_CATALOG.filter((model) => model.modelId === "deepseek-flash");
  assert.equal(deepSeekFlash.length, 2);
  assert.ok(deepSeekFlash.every((model) => /same Flash API model/.test(model.note)));
  assert.match(
    LLM_MODEL_CATALOG.find((model) => model.provider === "Groq" && model.tier === 2).note,
    /Preview/
  );
});

test("migrates saved model choices to a current provider model and leaves current choices intact", () => {
  assert.deepEqual(resolveCatalogModelSelection("OpenAI", "GPT-4.1 mini"), {
    model: "GPT-6.2 Sol",
    changed: true
  });
  assert.deepEqual(resolveCatalogModelSelection("Google", "Gemini 4 Carbon"), {
    model: "Gemini 4 Carbon",
    changed: false
  });
  assert.deepEqual(resolveCatalogModelSelection("Anthropic", "Removed model"), {
    model: "Claude Fable 5.2",
    changed: true
  });
});
