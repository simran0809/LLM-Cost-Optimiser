"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {
  WORKLOAD_SCHEMA,
  buildUserPrompt,
  createServer,
  normalizeWorkloads,
  validateAgainstSchema,
  validateWorkloadOutput
} = require("../server.js");

function validWorkload(overrides = {}) {
  return {
    name: "Support chat",
    provider: "OpenAI",
    model: "GPT-6.2 Sol",
    requestsPerMonth: 40000,
    inputTokens: 1400,
    outputTokens: 300,
    task: "chat",
    quality: "balanced",
    repeatedPrefixPercent: 50,
    batchablePercent: 20,
    inferredFields: [],
    ...overrides
  };
}

test("validates structured workload output against the strict JSON schema", () => {
  const result = { workloads: [validWorkload()] };
  assert.deepEqual(validateAgainstSchema(result, WORKLOAD_SCHEMA), []);
  assert.equal(validateWorkloadOutput(result), result);
});

test("rejects missing properties, unsupported enums, out-of-range values, and extra fields", () => {
  assert.throws(() => validateWorkloadOutput({ workloads: [{ ...validWorkload(), task: "other" }] }), /schema validation/);
  assert.throws(() => validateWorkloadOutput({ workloads: [{ ...validWorkload(), repeatedPrefixPercent: 110 }] }), /schema validation/);
  assert.throws(() => validateWorkloadOutput({ workloads: [{ ...validWorkload(), extra: true }] }), /schema validation/);
  assert.throws(() => validateWorkloadOutput({ workloads: [{ ...validWorkload(), requestsPerMonth: 1.5 }] }), /schema validation/);
});

test("rejects a model that does not belong to the extracted provider", () => {
  assert.throws(() => validateWorkloadOutput({
    workloads: [validWorkload({ provider: "Google", model: "GPT-6.2 Sol" })]
  }), /does not match its provider/);
});

test("fills safe draft defaults, keeps unknown volumes blank, and marks inferred fields", () => {
  const [workload] = normalizeWorkloads({
    workloads: [validWorkload({
      name: null,
      provider: null,
      model: null,
      requestsPerMonth: null,
      inputTokens: null,
      outputTokens: null,
      task: null,
      quality: null,
      repeatedPrefixPercent: null,
      batchablePercent: null,
      inferredFields: []
    })]
  });
  assert.equal(workload.provider, "OpenAI");
  assert.equal(workload.model, "GPT-6.2 Sol");
  assert.equal(workload.requestsPerMonth, null);
  assert.equal(workload.inputTokens, null);
  assert.equal(workload.outputTokens, null);
  assert.equal(workload.task, "chat");
  assert.equal(workload.quality, "balanced");
  assert.equal(workload.repeatedPrefixPercent, 0);
  assert.ok(workload.inferredFields.includes("provider"));
  assert.ok(workload.inferredFields.includes("requestsPerMonth"));
  assert.ok(workload.inferredFields.includes("repeatedPrefixPercent"));
  assert.match(workload.modelNotice, /draft default/);
});

test("builds the prompt with a JSON-encoded description and current model catalogue", () => {
  const prompt = buildUserPrompt('The text says "hello" and has 20k requests.');
  assert.match(prompt, /OpenAI: GPT-6.2 Sol/);
  assert.match(prompt, /"The text says \\"hello\\" and has 20k requests\."/);
});

test("AI-off endpoint returns a clear manual fallback without making an LLM request", async (t) => {
  let fetchCalled = false;
  const server = createServer({
    apiKey: "",
    fetchImpl: async () => {
      fetchCalled = true;
      throw new Error("The LLM must not be called when AI is off.");
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const address = server.address();
  const response = await fetch(`http://127.0.0.1:${address.port}/api/workloads/parse`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ description: "A support bot with 40,000 chats each month." })
  });
  const body = await response.json();
  assert.equal(response.status, 503);
  assert.equal(body.manualFallback, true);
  assert.match(body.message, /AI drafting is off/);
  assert.equal(fetchCalled, false);
});

test("structured extraction endpoint returns normalized editable lines and records token spend", async (t) => {
  const budgetFile = path.join(os.tmpdir(), `llm-optimizer-budget-${process.pid}-${Date.now()}.json`);
  const server = createServer({
    apiKey: "test-key-not-sent-to-browser",
    budgetFile,
    fetchImpl: async (url, options) => {
      assert.equal(url, "https://api.openai.com/v1/responses");
      assert.equal(options.headers.Authorization, "Bearer test-key-not-sent-to-browser");
      const request = JSON.parse(options.body);
      assert.equal(request.text.format.type, "json_schema");
      assert.equal(request.text.format.strict, true);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          output_text: JSON.stringify({
            workloads: [validWorkload({
              requestsPerMonth: null,
              inputTokens: null,
              outputTokens: null,
              inferredFields: ["requestsPerMonth", "inputTokens", "outputTokens"]
            })]
          }),
          usage: { input_tokens: 100, output_tokens: 50 }
        })
      };
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    if (fs.existsSync(budgetFile)) fs.rmSync(budgetFile);
  });

  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/workloads/parse`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ description: "A support bot with unknown volume and token counts." })
  });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.workloads.length, 1);
  assert.equal(body.workloads[0].requestsPerMonth, null);
  assert.equal(body.workloads[0].inputTokens, null);
  assert.equal(body.workloads[0].outputTokens, null);
  assert.ok(body.workloads[0].inferredFields.includes("requestsPerMonth"));
  const budget = JSON.parse(fs.readFileSync(budgetFile, "utf8"));
  assert.ok(budget.spent > 0);
  assert.equal(budget.reserved, 0);
});
