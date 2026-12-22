# Pricing sources

The model catalogue rates were checked against provider documentation on **2026-12-21**. Rates are USD per 1 million tokens; the UI converts the estimates at the fixed reference rate **₹90 = USD $1**. This is not a live FX quote and excludes taxes, non-token charges, negotiated discounts, and provider-specific billing adjustments. Prices and model availability can change; confirm current terms before making a purchasing decision.

## Catalogue rates

| Provider | Model | Input / output | Cached input / first write | Official source |
|---|---|---:|---:|---|
| OpenAI | GPT-6.3 Astra | $8 / $40 | $0.40 / $10 | [Standard pricing](https://developers.openai.com/api/docs/pricing) |
| OpenAI | GPT-6.2 Sol | $2 / $10 | $0.10 / $2.50 | [Standard pricing](https://developers.openai.com/api/docs/pricing) |
| OpenAI | GPT-6 Luna | $0.10 / $0.50 | $0.01 / $0.125 | [Standard pricing](https://developers.openai.com/api/docs/pricing) |
| Anthropic | Claude Fable 5.2 | $8 / $40 | $0.20 / $10 | [Claude pricing](https://platform.claude.com/docs/en/about-claude/pricing) |
| Anthropic | Claude Opus 5.5 | $4 / $20 | $0.20 / $5 | [Claude pricing](https://platform.claude.com/docs/en/about-claude/pricing) |
| Anthropic | Claude Sonnet 5.5 | $2 / $10 | $0.10 / $2.50 | [Claude pricing](https://platform.claude.com/docs/en/about-claude/pricing) |
| Anthropic | Claude Haiku 5.5 | $0.10 / $0.50 | $0.01 / $0.125 | [Claude pricing](https://platform.claude.com/docs/en/about-claude/pricing) |
| Google | Gemini 4 Carbon | $4 / $20 | $0.20 / implicit | [Gemini API pricing](https://aistudio.google.com/docs/pricing) |
| Google | Gemini 4 Neon | $3 / $15 | $0.15 / implicit | [Gemini API pricing](https://aistudio.google.com/docs/pricing) |
| Google | Gemini Helium | $1.50 / $7.50 | $0.075 / implicit | [Gemini API pricing](https://aistudio.google.com/docs/pricing) |
| Mistral | Mistral Large 4 | $0.70 / $2.10 | $0.07 / base input | [Mistral pricing](https://docs.mistral.ai/inference/pricing/) |
| Mistral | Mistral 5 Flash | $0.21 / $0.60 | $0.025 / base input | [Mistral pricing](https://docs.mistral.ai/inference/pricing/) |
| Mistral | Mistral 5 Nano | $0.105 / $0.30 | $0.0125 / base input | [Mistral pricing](https://docs.mistral.ai/inference/pricing/) |
| DeepSeek | DeepSeek V4 Pro | $1.32 / $3.96 | $0.044 / cache miss | [DeepSeek pricing](https://api-docs.deepseek.com/quick_start/pricing) |
| DeepSeek | DeepSeek V4.1 Flash (thinking) | $0.30 / $1.20 | $0.006 / cache miss | [DeepSeek pricing](https://api-docs.deepseek.com/quick_start/pricing) |
| DeepSeek | DeepSeek V4.1 Flash (non-thinking) | $0.30 / $1.20 | $0.006 / cache miss | [DeepSeek pricing](https://api-docs.deepseek.com/quick_start/pricing) |
| Groq | GPT-OSS 120B | $0.33 / $0.71 | Not listed | [Groq supported models](https://console.groq.com/docs/models) |
| Groq | Qwen 3.8 27B (Preview) | $0.80 / $4.00 | Not listed | [Groq supported models](https://console.groq.com/docs/models) |
| Groq | GPT-OSS 20B | $0.17 / $0.36 | Not listed | [Groq supported models](https://console.groq.com/docs/models) |

## Interpretation and estimator limits

- OpenAI rates use Standard, short-context pricing (up to 272,000 input tokens, including cached input). Cache writes use the 30-minute rate.
- Anthropic rates use the first-party global API. Cache writes use the 5-minute rate; Haiku pricing is for prompts up to 100,000 tokens.
- Google rates use the Standard paid tier. The provider documents implicit caching, not a separately priced explicit cache write.
- Mistral lists a cached-input price; the simple calculator assumes the first repeated prefix is billed at the regular input rate.
- DeepSeek rates use peak-hour pricing to avoid assuming a workload's request times. The official API currently lists two model IDs. The two Flash choices in this catalogue are thinking/non-thinking modes of the same `deepseek-flash` model, not separate model IDs.
- Groq's Qwen 3.8 27B entry is a Preview model. Groq says Preview models are for evaluation and should not be used in production. Its other priced, general-purpose open-weight choices are GPT-OSS 120B and GPT-OSS 20B.
- Cache savings are simplified to one initial prefix write and subsequent cached reads. Real cache eligibility, minimum prefix sizes, expiry, and request timing are not simulated.
- Batch savings and the 20% committed-capacity discount are assignment/demo assumptions, not provider-quoted rates. The model estimator does not apply provider-specific batch rates or eligibility rules.
- Tier and task-fit labels are heuristic. They are not benchmark-backed claims that one model can replace another.
