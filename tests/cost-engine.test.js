"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { costPerMonth, optimizeWorkload } = require("../cost-engine.js");
const { scaledQuantity, formatIndianCount } = require("../india-locale.js");
const { INR_PER_USD, formatInrFromUsd } = require("../india-currency.js");

const models = [
  { provider: "OpenAI", model: "Large", input: 10, output: 20, cacheRead: 1, cacheWrite: 10, tier: 3, tasks: ["chat"] },
  { provider: "OpenAI", model: "Medium", input: 2, output: 4, cacheRead: 0.5, cacheWrite: 2, tier: 2, tasks: ["chat"] },
  { provider: "Groq", model: "Small", input: 0.2, output: 0.4, cacheRead: null, cacheWrite: null, tier: 1, tasks: ["chat"] },
  { provider: "OpenAI", model: "Tagger", input: 0.1, output: 0.2, cacheRead: null, cacheWrite: null, tier: 1, tasks: ["classification"] }
];

function line(overrides = {}) {
  return {
    name: "test", provider: "OpenAI", model: "Large", requests: 1000,
    inputTokens: 1000, outputTokens: 100, task: "chat", quality: "balanced",
    repeated: 0, batchable: 0, ...overrides
  };
}

test("calculates input and output token costs per million", () => {
  assert.equal(costPerMonth(models[0], line()), 12);
});

test("selects the cheapest eligible tier for the task", () => {
  const result = optimizeWorkload(models, line());
  assert.equal(result.chosen.model, "Medium");
  assert.equal(result.downgrade, 9.6);
});

test("keeps the frontier model when the quality bar requires it", () => {
  const result = optimizeWorkload(models, line({ quality: "frontier" }));
  assert.equal(result.chosen.model, "Large");
  assert.equal(result.downgrade, 0);
});

test("does not recommend a cheaper model that is not tagged for the task", () => {
  const result = optimizeWorkload(models, line({ task: "classification" }));
  assert.equal(result.chosen.model, "Large");
});

test("counts one cache write and later cache reads, not a write per request", () => {
  const result = optimizeWorkload(models, line({ repeated: 50 }));
  const normalPrefix = 1000 * 500 * 2 / 1_000_000;
  const cacheWrite = 500 * 2 / 1_000_000;
  const cacheReads = 999 * 500 * 0.5 / 1_000_000;
  assert.equal(result.caching, normalPrefix - cacheWrite - cacheReads);
});

test("does not claim cache savings for a one-request workload", () => {
  const result = optimizeWorkload(models, line({ requests: 1, repeated: 80 }));
  assert.equal(result.caching, 0);
});

test("applies batch discount only to the batchable share after caching", () => {
  const result = optimizeWorkload(models, line({ batchable: 40 }));
  assert.ok(Math.abs(result.batchable - (result.originalCost - result.downgrade) * 0.4 * 0.5) < 1e-12);
});

test("routes only non-frontier traffic and applies the capacity discount last", () => {
  const balanced = optimizeWorkload(models, line());
  const frontier = optimizeWorkload(models, line({ quality: "frontier" }));
  assert.ok(balanced.routing > 0);
  assert.equal(frontier.routing, 0);
  assert.ok(Math.abs(balanced.committedCapacity - (balanced.originalCost - balanced.downgrade - balanced.caching - balanced.batchable - balanced.routing) * 0.2) < 1e-12);
  assert.ok(Math.abs(
    balanced.downgrade + balanced.caching + balanced.batchable + balanced.routing +
      balanced.committedCapacity - balanced.savings
  ) < 1e-12);
});

test("keeps each saving lever bounded by remaining spend", () => {
  const result = optimizeWorkload(models, line({
    requests: 0, inputTokens: 0, outputTokens: 0,
    repeated: 90, batchable: 100
  }));
  assert.ok(result.optimized >= 0);
  assert.ok(result.caching <= result.originalCost);
  assert.ok(result.batchable <= result.originalCost);
  assert.ok(result.savings >= 0);
});

test("parses lakh and crore volume units for India-focused intake", () => {
  assert.equal(scaledQuantity("2.5", "lakh"), 250000);
  assert.equal(scaledQuantity("1.2", "crore"), 12000000);
  assert.equal(scaledQuantity("4", "k"), 4000);
});

test("formats workload volumes using Indian digit grouping", () => {
  assert.equal(formatIndianCount(200000), "2,00,000");
});

test("converts USD estimate amounts using the stated fixed INR reference rate", () => {
  assert.equal(INR_PER_USD, 90);
  assert.equal(formatInrFromUsd(688), "₹61,920");
  assert.equal(formatInrFromUsd(50), "₹4,500");
});
