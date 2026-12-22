# LLM Cost Optimiser

LLM Cost Optimiser is a responsive local web app for exploring LLM API spend. It lets engineers add several workloads, optionally use an LLM to draft workload lines from plain English, review inferred values, compare deterministic cost estimates, and share a report link that contains no email or company fields.

## Run locally

This project has no runtime dependencies. Use Node.js 20 or newer.

```sh
npm test
npm run check
npm start
```

Open `http://localhost:4173`. Node.js 20 or newer is required; there are no runtime dependencies. Without an `OPENAI_API_KEY`, AI drafting is off but the manual form and deterministic calculator still work. To enable drafting, set `OPENAI_API_KEY` in the local server process environment before `npm start`. The default extraction model is `gpt-6-luna`; `OPENAI_MODEL` may select another OpenAI model present in the dated catalogue. Never put API keys in browser code or commit them. Workload inputs are stored in the browser's local storage; use the browser's site-data controls to clear them.

## Deploy to Vercel

The static app is served from the project root, and `api/[...route].js` exposes the health and workload-drafting endpoints as a Vercel Function. From the project directory, sign in with the Vercel CLI and deploy with `npx vercel --prod`. AI drafting remains off unless `OPENAI_API_KEY` is configured as a Vercel environment variable; never commit the key. The function's temporary budget file is instance-local and ephemeral, so it is not a distributed production spend limit.

## What works in this prototype

- Responsive landing page and workload calculator.
- Multiple editable workload lines with task, quality, caching, and batch inputs.
- Optional OpenAI structured-output intake, called only when the user clicks Draft with AI. The server validates the response against a JSON Schema and maps inferred values into editable fields.
- Field-level inferred markers, blank unknown request/token counts, and a review confirmation required before calculating an AI draft.
- Manual workload entry and deterministic estimates work when AI is unconfigured or unavailable; failures preserve the description and existing workloads.
- Dated model catalogue covering OpenAI, Anthropic, Google, Mistral, DeepSeek, and Groq-hosted open-weight models, with flagship/mid-tier/smallest selector labels.
- India-focused English copy and request-volume parsing for lakh/crore; USD-based estimate math is displayed in INR at a fixed illustrative ₹90/USD rate.
- Deterministic estimates for downgrade, cache, batch, routing, and committed-capacity assumptions.
- Local persistence and a share URL containing only workload names, providers, volume, models, and estimate totals.
- Automated cost-engine and model-catalogue tests.

## Important limitations before production

Model rates are a dated snapshot from official provider pages, checked 2026-12-21; they are not live prices and may change. The tier/task-fit labels are heuristic, not benchmark-backed. See [PRICING_SOURCES.md](./PRICING_SOURCES.md) for rate assumptions and [MODEL_TIERS.md](./MODEL_TIERS.md) for provider-specific caveats. Validate current provider prices and run your own evaluations before using estimates to make production decisions.

This is not yet the complete take-home MVP: there is no database, lead form, transactional email, or dynamic Open Graph image. The local server has a per-process IP rate limit and a persistent $5/day reservation-based AI budget; Vercel uses an ephemeral instance-local budget file, so a production deployment should replace these controls with distributed infrastructure. When Draft with AI is clicked and configured, the description is sent to OpenAI through the server. No description is sent when AI is off. Real customer conversations, a six-day work log, personal retrospective, screenshots, and a demo recording must come from the submitter; they must not be fabricated.

## Decisions

1. **Plain HTML, CSS, and JavaScript:** the assignment prioritizes a fast, accessible tool; this keeps the prototype light and build-free.
2. **No analytics or account gate:** the first useful estimate is available without collecting identity data.
3. **Deterministic math:** recommendations and costs do not depend on generative output.
4. **Optional structured intake:** only the description-to-workload conversion uses an LLM; the prompt and server-side JSON Schema validation are documented in [PROMPTS.md](./PROMPTS.md).
5. **Dated price snapshot:** rates are checked against official provider pages and are visibly date-qualified; token pricing and the fixed INR conversion are still estimates, not quotes.

## Sources and assumptions

Provider pricing and benchmark links are collected in [PRICING_SOURCES.md](./PRICING_SOURCES.md) and [MODEL_TIERS.md](./MODEL_TIERS.md). The cost order and simplifying assumptions are explained in [ARCHITECTURE.md](./ARCHITECTURE.md). These documents describe prototype behavior, not a production-ready quote engine.
