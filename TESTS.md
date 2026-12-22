# Automated tests

| File | Coverage | Run |
|---|---|---|
| `tests/cost-engine.test.js` | Token-cost arithmetic; eligible quality tier; frontier constraint; task compatibility; cache write/read math; one-request cache edge; batch share; routing and committed-discount order; non-negative/bounded savings | `npm test` |
| `tests/model-catalog.test.js` | Required providers and tier coverage; model metadata/pricing/source shape; DeepSeek mode and Groq Preview disclosures; saved-model migration | `npm test` |
| `tests/server.test.js` | Strict output-schema validation; provider/model consistency; inferred defaults and unknown values; prompt composition; AI-off manual fallback without a provider call | `npm test` |

Run JavaScript syntax checks with `npm run check`.
