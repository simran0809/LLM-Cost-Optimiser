# Architecture

## System diagram

```text
Browser
  ├─ index.html + styles.css (responsive UI)
  ├─ app.js (form state, AI intake UX, report rendering, share URL)
  ├─ model-catalog.js (dated model metadata, token rates, and legacy-model migration)
  ├─ cost-engine.js (pure deterministic estimates)
  └─ localStorage (workload inputs only)
          │
          └─ POST /api/workloads/parse (only after explicit user action)
               └─ server.js → OpenAI Responses API (strict JSON Schema)
```

## Data flow

1. A user adds workload lines manually, or explicitly clicks Draft with AI to send a description to the local server. With no API key or an endpoint failure, the description and manual form remain available.
2. `server.js` sends the description and supported model names to OpenAI using the full prompts in `PROMPTS.md` and strict structured output. It validates all response fields and provider/model pairs against the schema and catalogue before returning a draft.
3. The browser marks inferred fields, keeps unknown request/token counts blank, and requires a review confirmation before calculating. Users can change provider, model, monthly requests, input/output token estimates, task, quality bar, repeated-prefix share, and batchable share.
4. `model-catalog.js` supplies the dated provider catalogue. `cost-engine.js` prices the current model and evaluates only entries whose task labels and tier satisfy the chosen quality bar. It makes no LLM calls.
5. The engine applies model substitution, cache savings, batch pricing, traffic routing, then committed-capacity discount. Each amount is subtracted from the remaining USD spend before the next lever is calculated. Committed capacity is last and is assumed to discount the remaining total by 20%.
6. Results are converted for display at the fixed reference rate of ₹90 per USD. The share URL encodes the unrounded report summary; it does not include email or company data.

## Stack choice

The prototype uses semantic HTML, responsive CSS, and dependency-free JavaScript so it can be served as static files, inspected easily, and loaded quickly. The cost engine is separated from DOM code and has Node's built-in test runner coverage.

## Cost and latency bounds

Only the opt-in description parser calls an LLM. Text intake is limited to 1,200 characters; `server.js` enforces a 15-second timeout, an in-process per-IP rate limit, and a persistent $5/day budget reservation. The API key remains on the server. Missing configuration, provider failures, timeout, invalid JSON, schema errors, and budget exhaustion return a clear manual-form fallback. Production should replace the local rate-limit store with a distributed limiter and use shared durable budget state.

## Scaling to 10,000 reports/day

Use a stateless edge/serverless frontend and API, a managed database with report IDs and expiry, queue lead-email sends, and a distributed rate limiter. Add a versioned pricing catalogue updated from provider sources with review, and cache immutable price snapshots. Put all API credentials server-side, enforce daily LLM spend budgets at both application and provider level, monitor p95 latency and failed intake rates, and make report retrieval read-only and privacy-minimizing.

## Simplifying assumptions and known gaps

- The dated provider model and price snapshot lives in `model-catalog.js`; prices and tier assignments are described in `PRICING_SOURCES.md` and `MODEL_TIERS.md`.
- A cacheable repeated prefix is assumed to be written once and read for every later request in the month. Cache TTL expiry, minimum cacheable-token lengths, invalidation, and write retries are not modeled.
- Batch pricing is assumed to reduce the selected batchable share's post-cache spend by 50%.
- Routing assumes 20% of non-batched, non-frontier spend can use the least expensive task-compatible tier-1 model. Its modeled reduction is a proportion of the post-cache spend, so it does not reuse the full pre-cache savings delta.
- A 20% committed-use discount is applied to the post-routing balance. Real qualification, capacity, and contract terms are not modeled.
- No database, lead capture, email, dynamic report-image endpoint, or production deployment is included.
